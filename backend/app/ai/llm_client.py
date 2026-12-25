"""RetailIQ AI LLM Client with Gemini API Integration & Deterministic Analytics.

Key features:
1. Strict system instruction adherence and structured 5-part response format:
   - Direct Answer
   - Key Numbers
   - Short Explanation
   - Business Insight
   - Data Limitation
2. Uses verified calculations from RetailCalculationEngine as source-of-truth.
3. Never hallucinates financial figures or assumes unavailable columns.
4. Identifies unavailable data clearly.
5. Respects user-selected display currency (INR, USD, EUR, GBP, AED, JPY, CAD, AUD, SGD).
6. API timeout handling, controlled retries with exponential backoff, rate-limit (429) handling.
7. Safe, sanitized error messages without exposing API keys or server internals.
"""

import os
import re
import time
from pathlib import Path
from typing import List, Dict, Any, Tuple, Optional
import pandas as pd
import numpy as np

from backend.app.core.config import GEMINI_API_KEY, DATA_DIR
from backend.app.ai.prompts import (
    RETAIL_SYSTEM_PROMPT,
    generate_retail_prompt,
    get_currency_symbol,
)
from backend.app.ai.conversation_context import ConversationContextService
from backend.app.utils.file_handler import load_dataframe_from_path
from backend.app.services.calculation_engine import RetailCalculationEngine

# In-memory DataFrame cache to make queries instantaneous
_DF_CACHE: Dict[str, pd.DataFrame] = {}


def get_cached_dataframe(file_path: Optional[str]) -> Optional[pd.DataFrame]:
    """Retrieve or load cached DataFrame safely."""
    if not file_path:
        return None
    p = Path(file_path)
    if not p.exists():
        p = DATA_DIR / p.name
        if not p.exists():
            return None

    try:
        mtime = p.stat().st_mtime
        cache_key = f"{p}_{mtime}"
        if cache_key in _DF_CACHE:
            return _DF_CACHE[cache_key]
        df = load_dataframe_from_path(p)
        _DF_CACHE[cache_key] = df
        return df
    except Exception as e:
        print(f"[RetailIQ] Error loading dataframe for chat: {e}")
        return None


def format_structured_response(
    direct_answer: str,
    key_numbers: List[str],
    explanation: str,
    insight: str,
    data_limitation: str = "None - verified from dataset records"
) -> str:
    """Format answer adhering to mandatory RetailIQ 5-section layout."""
    nums_str = "\n".join(f"- {num}" for num in key_numbers) if key_numbers else "- No specific metric breakdown available"
    return (
        f"### Direct Answer\n{direct_answer}\n\n"
        f"### Key Numbers\n{nums_str}\n\n"
        f"### Short Explanation\n{explanation}\n\n"
        f"### Business Insight\n{insight}\n\n"
        f"### Data Limitation\n{data_limitation}"
    )


class RetailLLMClient:
    """Client for generating retail business intelligence insights with Gemini."""

    def __init__(self):
        self.api_key = GEMINI_API_KEY
        self.has_gemini = False
        self.is_modern_sdk = False
        self.model_name = "gemini-3.8-flash"

        # Initialize Gemini API safely
        if self.api_key and len(self.api_key.strip()) > 15 and not self.api_key.startswith("AQ."):
            # Try modern google-genai SDK first
            try:
                from google import genai
                self.client = genai.Client(api_key=self.api_key)
                self.is_modern_sdk = True
                self.has_gemini = True
            except Exception:
                try:
                    import google.generativeai as legacy_genai
                    legacy_genai.configure(api_key=self.api_key)
                    self.legacy_model = legacy_genai.GenerativeModel(
                        model_name="gemini-1.5-flash",
                        system_instruction=RETAIL_SYSTEM_PROMPT
                    )
                    self.is_modern_sdk = False
                    self.has_gemini = True
                except Exception as e:
                    print(f"[RetailIQ] Gemini initialization note: {e}")
                    self.has_gemini = False

    def _call_gemini_with_retry(
        self,
        full_prompt: str,
        max_retries: int = 3,
        timeout_seconds: int = 15
    ) -> Optional[str]:
        """Call Gemini API with timeout handling, exponential backoff, and rate-limit safety."""
        if not self.has_gemini:
            return None

        delay = 1.0
        for attempt in range(1, max_retries + 1):
            try:
                if self.is_modern_sdk:
                    response = self.client.interactions.create(
                        model=self.model_name,
                        input=full_prompt,
                        system_instruction=RETAIL_SYSTEM_PROMPT,
                    )
                    text = getattr(response, "output_text", None) or getattr(response, "text", None)
                else:
                    response = self.legacy_model.generate_content(
                        full_prompt,
                        request_options={"timeout": timeout_seconds}
                    )
                    text = response.text if response else None

                if text and len(text.strip()) > 15:
                    return text.strip()

            except Exception as e:
                err_lower = str(e).lower()
                is_rate_limit = "429" in err_lower or "resource_exhausted" in err_lower or "quota" in err_lower
                is_timeout = "timeout" in err_lower or "timed out" in err_lower
                is_transient = "503" in err_lower or "unavailable" in err_lower or "connection" in err_lower

                # Backoff and retry on transient issues
                if attempt < max_retries and (is_rate_limit or is_timeout or is_transient):
                    sleep_time = delay * (2 ** (attempt - 1))
                    time.sleep(sleep_time)
                    continue

                safe_reason = "Rate-limited" if is_rate_limit else ("Timeout" if is_timeout else "Service unavailable")
                print(f"[RetailIQ] Gemini API notice ({safe_reason} on attempt {attempt}). Using verified calculation fallback.")
                break

        return None

    def ask(
        self,
        question: str,
        context_chunks: List[str],
        dataset_info: Dict[str, Any],
        conversation_history: Optional[List[Dict[str, str]]] = None
    ) -> Tuple[str, List[str]]:
        """Process question and synthesize structured answer grounded in verified facts and conversation context."""
        df = get_cached_dataframe(dataset_info.get("file_path"))
        display_curr = dataset_info.get("display_currency", "USD")
        curr_symbol = get_currency_symbol(display_curr)

        # 1. Deterministic calculation & verified answer synthesis (with conversational follow-up resolution)
        computed_answer, followups = self._compute_retail_answer(
            question=question,
            df=df,
            dataset_info=dataset_info,
            context_chunks=context_chunks,
            currency_symbol=curr_symbol,
            currency_code=display_curr,
            conversation_history=conversation_history
        )

        # 2. Call Gemini model when available with verified ground truth and recent history
        if self.has_gemini:
            try:
                hist_str = ConversationContextService.format_history_for_prompt(conversation_history) if conversation_history else None
                full_prompt = generate_retail_prompt(
                    question=question,
                    context_chunks=context_chunks,
                    dataset_info=dataset_info,
                    ground_truth=computed_answer,
                    display_currency=display_curr,
                    conversation_context=hist_str
                )
                gemini_text = self._call_gemini_with_retry(full_prompt, max_retries=3, timeout_seconds=15)
                if gemini_text:
                    return gemini_text, followups
            except Exception as e:
                print(f"[RetailIQ] Gemini generation notice: {e}")

        # 3. Fallback to deterministic structured response
        return computed_answer, followups

    def _compute_retail_answer(
        self,
        question: str,
        df: Optional[pd.DataFrame],
        dataset_info: Dict[str, Any],
        context_chunks: List[str],
        currency_symbol: str = "$",
        currency_code: str = "USD",
        conversation_history: Optional[List[Dict[str, str]]] = None
    ) -> Tuple[str, List[str]]:
        """Produce verified, deterministic calculation in the exact 5-section format."""
        # Conversational coreference & follow-up resolution
        followup = ConversationContextService.resolve_followup(question, conversation_history, df) if conversation_history else {"is_followup": False}
        effective_q = followup.get("enriched_query", question)
        q_lower = effective_q.lower()
        filename = dataset_info.get("filename", "Current Dataset")
        metrics = dataset_info.get("summary_metrics", {})
        kpis = metrics.get("kpis", {})

        # Handle unavailable data entirely
        if df is None or df.empty:
            direct = f"Cannot verify answer: dataset records for '{filename}' are currently unavailable."
            return format_structured_response(
                direct_answer=direct,
                key_numbers=["Records: 0 available"],
                explanation="The dataset file could not be read or contains no valid rows.",
                insight="Please re-upload or select an active retail dataset to enable live analysis.",
                data_limitation="Dataset file is empty or missing from disk."
            ), ["Upload a dataset", "Select another dataset"]

        engine = RetailCalculationEngine(df)

        # 1. Concept: FIFO / LIFO / Gross Margin / COGS definition
        if "fifo" in q_lower:
            return format_structured_response(
                direct_answer="FIFO (First-In, First-Out) is an inventory valuation method where items acquired first are recorded as sold first.",
                key_numbers=["Method: FIFO (First-In, First-Out)", "Inventory Match: Oldest stock cost matched to current sales"],
                explanation="In inflationary markets, FIFO yields higher net profit and higher ending inventory asset valuations on balance sheets.",
                insight="Use FIFO for perishable or seasonal retail inventory to minimize expiration and dead stock.",
                data_limitation="None - general retail concept definition."
            ), ["What is LIFO?", "How is gross margin calculated?"]

        if "aov" in q_lower and any(w in q_lower for w in ["what is", "define", "explain", "meaning"]):
            return format_structured_response(
                direct_answer="Average Order Value (AOV) measures the average monetary amount spent by customers each time an order is placed.",
                key_numbers=["Formula: Total Revenue ÷ Total Unique Orders", f"Current Dataset AOV: {currency_symbol}{engine.get_average_order_value():,.2f}"],
                explanation="AOV tracks customer spending depth per transaction and identifies the effectiveness of pricing and bundling.",
                insight="Implement minimum spend thresholds for free shipping or volume discounts to lift AOV by 15-20%.",
                data_limitation="None - verified from dataset records."
            ), ["Show total revenue", "What are the top 3 best selling products?"]

        if "gross margin" in q_lower and any(w in q_lower for w in ["what is", "define", "explain", "meaning"]):
            margin = engine.get_profit_margin()
            return format_structured_response(
                direct_answer="Gross Margin is the percentage of total sales revenue remaining after deducting direct Cost of Goods Sold (COGS).",
                key_numbers=["Formula: ((Revenue - COGS) ÷ Revenue) × 100", f"Current Dataset Margin: {margin:.2f}%"],
                explanation="It reveals how efficiently the retailer produces or acquires merchandise relative to sales price.",
                insight="Focus promotional campaigns on high-margin categories to maximize retained earnings without inflating operational costs.",
                data_limitation="None - verified from dataset records."
            ), ["What is our total profit?", "Which product is most profitable?"]

        # 2. Conversational Product Comparison & Follow-Ups
        if any(w in q_lower for w in ["compare", "versus", "vs", "difference between", "better than", "higher than"]):
            # Check product comparison first
            p1_cand = followup.get("resolved_subject")
            p2_cand = followup.get("comparison_target")

            # Check if explicit products were mentioned in the query
            all_prods_list = engine.get_all_products(limit=30)
            prods_in_query = [p["product"] for p in all_prods_list if p["product"].lower() in q_lower]

            if len(prods_in_query) >= 2:
                p1_cand, p2_cand = prods_in_query[0], prods_in_query[1]
            elif len(prods_in_query) == 1:
                if p1_cand and p1_cand.lower() != prods_in_query[0].lower():
                    p2_cand = prods_in_query[0]
                else:
                    p1_cand = prods_in_query[0]
                    if not p2_cand and len(all_prods_list) >= 2:
                        p2_cand = all_prods_list[1]["product"]

            if p1_cand and p2_cand and p1_cand.lower() != p2_cand.lower():
                comp = engine.compare_products(p1_cand, p2_cand)
                p1_info = comp.get("product_1", {})
                p2_info = comp.get("product_2", {})
                if p1_info.get("found") or p2_info.get("found"):
                    leader = comp["leader"]
                    trailer = comp["trailer"]
                    diff = comp["revenue_diff"]
                    pct = comp["percent_difference"]
                    lead_rev = max(p1_info.get("revenue", 0), p2_info.get("revenue", 0))
                    trail_rev = min(p1_info.get("revenue", 0), p2_info.get("revenue", 0))

                    return format_structured_response(
                        direct_answer=f"**{leader}** outperforms **{trailer}** with {currency_symbol}{lead_rev:,.2f} in revenue compared to {currency_symbol}{trail_rev:,.2f} (a difference of {currency_symbol}{diff:,.2f}, or +{pct:.1f}%).",
                        key_numbers=[
                            f"{p1_info.get('product', p1_cand)}: {currency_symbol}{p1_info.get('revenue', 0):,.2f} ({p1_info.get('quantity', 0):,} units)",
                            f"{p2_info.get('product', p2_cand)}: {currency_symbol}{p2_info.get('revenue', 0):,.2f} ({p2_info.get('quantity', 0):,} units)",
                            f"Revenue Difference: {currency_symbol}{diff:,.2f}",
                            f"Volume Difference: {abs(p1_info.get('quantity', 0) - p2_info.get('quantity', 0)):,} units",
                            f"Leading Performer: {leader}"
                        ],
                        explanation=f"Comparative transaction aggregation of verified records in {filename}.",
                        insight=f"Pair **{trailer}** with **{leader}** in promotional cross-sell kits to lift catalog velocity.",
                        data_limitation="None - verified from dataset transaction records."
                    ), [f"What is our best-selling product?", f"Which product is most profitable?", "Show category sales"]

            # Month-to-month comparison
            month_map = {
                "january": "-01", "february": "-02", "march": "-03", "april": "-04",
                "may": "-05", "june": "-06", "july": "-07", "august": "-08",
                "september": "-09", "october": "-10", "november": "-11", "december": "-12"
            }
            months_found = [m for m in month_map.keys() if re.search(rf"\b{m}\b", q_lower)]
            if len(months_found) >= 2:
                monthly_list = engine.get_monthly_sales()
                m1_name, m2_name = months_found[0].capitalize(), months_found[1].capitalize()
                m1_rev, m2_rev = 0.0, 0.0
                for item in monthly_list:
                    p = str(item.get("period", ""))
                    if month_map[months_found[0]] in p:
                        m1_rev = item.get("revenue", 0.0)
                    if month_map[months_found[1]] in p:
                        m2_rev = item.get("revenue", 0.0)
                diff = abs(m1_rev - m2_rev)
                leader = m1_name if m1_rev >= m2_rev else m2_name

                return format_structured_response(
                    direct_answer=f"{m1_name} generated {currency_symbol}{m1_rev:,.2f} while {m2_name} generated {currency_symbol}{m2_rev:,.2f}, resulting in a net difference of {currency_symbol}{diff:,.2f}.",
                    key_numbers=[
                        f"{m1_name} Sales: {currency_symbol}{m1_rev:,.2f}",
                        f"{m2_name} Sales: {currency_symbol}{m2_rev:,.2f}",
                        f"Absolute Variance: {currency_symbol}{diff:,.2f}",
                        f"Leading Period: {leader}"
                    ],
                    explanation=f"Revenue shifted by {currency_symbol}{diff:,.2f} between the two comparative monthly sales cycles.",
                    insight=f"Review marketing and inventory allocation to capitalize on seasonal demand patterns seen in {leader}.",
                    data_limitation="None - verified from dataset records."
                ), ["Show monthly sales trend", "Show category sales breakdown"]

        # 2b. Single-product follow-up (e.g., "how many units of it were sold?", "what is its revenue?")
        if followup.get("is_followup") and followup.get("resolved_subject") and not followup.get("comparison_target"):
            subj = followup["resolved_subject"]
            comp = engine.compare_products(subj, subj)
            stats = comp.get("product_1", {})
            if stats.get("found"):
                return format_structured_response(
                    direct_answer=f"**{stats['product']}** generated {currency_symbol}{stats['revenue']:,.2f} in total revenue across {stats['quantity']:,} units sold.",
                    key_numbers=[
                        f"Product: {stats['product']}",
                        f"Total Revenue: {currency_symbol}{stats['revenue']:,.2f}",
                        f"Units Sold: {stats['quantity']:,}"
                    ],
                    explanation=f"Aggregated transaction records for {stats['product']} from verified dataset records.",
                    insight="Ensure adequate replenishment lead-time for this active product.",
                    data_limitation="None - verified from dataset records."
                ), ["Compare it with the second-highest product", "What is our best-selling product?", "Show category sales"]

        # 3. Product Profitability: Most / Least profitable product
        if "most profitable" in q_lower or "highest profit product" in q_lower:
            mp = engine.get_most_profitable_product()
            return format_structured_response(
                direct_answer=f"The most profitable product is **{mp['product']}** with net profit of {currency_symbol}{mp['profit']:,.2f}.",
                key_numbers=[
                    f"Product: {mp['product']}",
                    f"Net Profit: {currency_symbol}{mp['profit']:,.2f}",
                    f"Profit Margin: {mp['profit_margin']:.2f}%"
                ],
                explanation=f"{mp['product']} achieved the highest retained profit after deducting unit acquisition costs.",
                insight="Feature this high-profit product prominently in promotional bundles to lift net profitability.",
                data_limitation="None - calculated from verified product sales and cost records."
            ), ["Which product is least profitable?", "Show all category sales"]

        if "least profitable" in q_lower or "lowest profit product" in q_lower:
            lp = engine.get_least_profitable_product()
            return format_structured_response(
                direct_answer=f"The least profitable product is **{lp['product']}** with net profit of {currency_symbol}{lp['profit']:,.2f}.",
                key_numbers=[
                    f"Product: {lp['product']}",
                    f"Net Profit: {currency_symbol}{lp['profit']:,.2f}",
                    f"Profit Margin: {lp['profit_margin']:.2f}%"
                ],
                explanation=f"{lp['product']} generated the lowest contribution margin among catalog products.",
                insight="Renegotiate wholesale vendor pricing or adjust retail price point to restore healthy margins.",
                data_limitation="None - calculated from verified product sales and cost records."
            ), ["Which product is most profitable?", "What are our total units sold?"]

        # 4. Profit & Cost Analysis / Growth Suggestions
        if any(w in q_lower for w in [
            "how to increase", "how can i improve", "how do i improve", "suggestion", "suggestions",
            "ways to increase", "improve sales", "improve profit", "increase profit", "increase sales",
            "boost sales", "boost profit", "recommendation", "recommendations", "strategy",
            "strategies", "grow sales", "grow profit", "tips to"
        ]):
            aov = engine.get_average_order_value()
            best_prod = engine.get_best_selling_product()
            cats = engine.get_category_wise_sales()
            top_cat = cats[0]["category"] if cats else "Core"
            margin = engine.get_profit_margin()
            uplift_target = aov * 1.15

            return format_structured_response(
                direct_answer=f"To systematically increase profit and sales, focus on lifting Average Order Value (AOV) to {currency_symbol}{uplift_target:,.2f} (+15%) and prioritizing your leading category **{top_cat}**.",
                key_numbers=[
                    f"Current AOV: {currency_symbol}{aov:,.2f}",
                    f"Target AOV (+15% Uplift): {currency_symbol}{uplift_target:,.2f}",
                    f"Hero Product: {best_prod['product']} ({currency_symbol}{best_prod['revenue']:,.2f})",
                    f"Leading Category: {top_cat}",
                    f"Current Margin: {margin:.2f}%"
                ],
                explanation="Synthesized from your actual transaction depth, top product revenue velocity, and category sales share.",
                insight=f"Create promotional bundles featuring **{best_prod['product']}** and introduce cross-selling at checkout with a minimum basket threshold of {currency_symbol}{round(aov * 1.25, -1)}.",
                data_limitation="None - strategic recommendations derived from verified dataset records."
            ), ["What is our best-selling product?", "Show category sales", "What is our average order value?"]

        if "profit margin" in q_lower or ("margin" in q_lower and "profit" in q_lower):
            margin = engine.get_profit_margin()
            profit = engine.get_total_profit()
            rev = engine.get_total_revenue()
            return format_structured_response(
                direct_answer=f"Your overall profit margin is **{margin:.2f}%** on net sales of {currency_symbol}{rev:,.2f}.",
                key_numbers=[
                    f"Profit Margin: {margin:.2f}%",
                    f"Total Net Profit: {currency_symbol}{profit:,.2f}",
                    f"Total Revenue: {currency_symbol}{rev:,.2f}"
                ],
                explanation="Calculated by dividing verified net profit by total revenue across all dataset transactions.",
                insight="Benchmark against industry averages (typically 35%-45% for retail) and prioritize high-margin merchandise.",
                data_limitation="None - verified from dataset records."
            ), ["What is our total cost?", "Which product is most profitable?"]

        if "profit" in q_lower and "margin" not in q_lower:
            profit = engine.get_total_profit()
            cost = engine.get_total_cost()
            rev = engine.get_total_revenue()
            return format_structured_response(
                direct_answer=f"Your total net profit is **{currency_symbol}{profit:,.2f}**.",
                key_numbers=[
                    f"Total Profit: {currency_symbol}{profit:,.2f}",
                    f"Total Revenue: {currency_symbol}{rev:,.2f}",
                    f"Total COGS: {currency_symbol}{cost:,.2f}"
                ],
                explanation="Calculated as Total Net Revenue minus direct Cost of Goods Sold.",
                insight="Sustaining positive net margins requires tight inventory cost controls during promotional markdown events.",
                data_limitation="None - verified from dataset records."
            ), ["What is our profit margin?", "Which category is most profitable?"]

        if "total cost" in q_lower or "cogs" in q_lower or (("cost" in q_lower or "expense" in q_lower) and "profit" not in q_lower and "unit" not in q_lower):
            cost = engine.get_total_cost()
            return format_structured_response(
                direct_answer=f"Your total cost of goods sold (COGS) is **{currency_symbol}{cost:,.2f}**.",
                key_numbers=[
                    f"Total COGS: {currency_symbol}{cost:,.2f}",
                    f"Total Units Sold: {engine.get_total_quantity_sold()}"
                ],
                explanation="Aggregated direct product procurement costs across all sold inventory line-items.",
                insight="Consolidate supplier purchasing volumes to negotiate tier-based discount rebates on fast-moving SKUs.",
                data_limitation="None - verified from dataset records."
            ), ["What is our total revenue?", "What is our net profit?"]

        # 5. Best / Lowest Selling Products (Highest / Lowest Revenue & Volume)
        if (
            any(w in q_lower for w in [
                "best selling", "top selling", "best product", "top product",
                "highest revenue", "highest sales", "most revenue", "highest selling",
                "generated the highest", "product generated the highest", "top seller"
            ])
            and "category" not in q_lower
            and "least" not in q_lower
            and "lowest" not in q_lower
            and "compare" not in q_lower
        ):
            best = engine.get_best_selling_product()
            return format_structured_response(
                direct_answer=f"The product with the highest revenue is **{best['product']}**, generating {currency_symbol}{best['revenue']:,.2f} across {best['quantity']} units sold.",
                key_numbers=[
                    f"Top Product: {best['product']}",
                    f"Revenue: {currency_symbol}{best['revenue']:,.2f}",
                    f"Units Sold: {best['quantity']}"
                ],
                explanation=f"{best['product']} drove the highest cumulative sales receipts in {filename}.",
                insight="Maintain adequate inventory cover for this hero item to avoid revenue loss from stockouts.",
                data_limitation="None - verified directly from dataset records."
            ), ["Compare it with the second-highest product", "What is our lowest-selling product?", "Show category sales"]

        if "lowest selling" in q_lower or "least selling" in q_lower or "worst selling" in q_lower or "lowest revenue product" in q_lower:
            lowest = engine.get_lowest_selling_product()
            return format_structured_response(
                direct_answer=f"The lowest-selling product is **{lowest['product']}** with {currency_symbol}{lowest['revenue']:,.2f} in sales across {lowest['quantity']} units.",
                key_numbers=[
                    f"Lowest Product: {lowest['product']}",
                    f"Revenue: {currency_symbol}{lowest['revenue']:,.2f}",
                    f"Units Sold: {lowest['quantity']}"
                ],
                explanation=f"{lowest['product']} recorded the lowest transaction velocity in the current period.",
                insight="Evaluate price elasticity or markdown promotions to clear slow-moving inventory.",
                data_limitation="None - verified from dataset records."
            ), ["What is our best-selling product?", "Which product is most profitable?", "Show category sales"]

        # 6. Product Catalog & Distinct Items Listing
        item_triggers = [
            "what are the items", "what items", "list items", "list of items", "all items",
            "items in this", "items in the", "items in dataset", "what are the products",
            "what products", "list products", "list of products", "all products",
            "products in this", "products in the", "products in dataset", "show items",
            "show products", "show the items", "show the products", "catalog", "which items",
            "what goods", "inventory items"
        ]
        if any(trig in q_lower for trig in item_triggers) or (
            ("item" in q_lower or "product" in q_lower) and any(w in q_lower for w in ["what are", "list all", "show all", "names", "available items", "contain", "include"])
        ):
            prods = engine.get_all_products(limit=30)
            if prods:
                prod_names = [p["product"] for p in prods]
                top_prods_str = ", ".join(prod_names[:6])
                sample_preview = top_prods_str + (f", and {len(prods) - 6} more" if len(prods) > 6 else "")

                key_items = [
                    f"{p['product']}: {p['quantity']:,} units sold ({currency_symbol}{p['revenue']:,.2f})"
                    for p in prods[:10]
                ]
                if len(prods) > 10:
                    key_items.append(f"... and {len(prods) - 10} additional items in catalog")

                return format_structured_response(
                    direct_answer=f"This dataset contains **{len(prods)} distinct catalog items** ({sample_preview}).",
                    key_numbers=key_items,
                    explanation=f"Aggregated unique catalog items, total units sold, and revenue contributions from verified dataset records.",
                    insight=f"Your top revenue item is **{prods[0]['product']}**, delivering {currency_symbol}{prods[0]['revenue']:,.2f} across {prods[0]['quantity']} units.",
                    data_limitation="None - verified directly from the dataset product column."
                ), ["Which product generated the highest revenue?", "Which product is most profitable?", "Show category sales"]
            else:
                avail_cols = dataset_info.get("available_columns", [])
                return format_structured_response(
                    direct_answer=f"No individual item or product column was identified in '{filename}'.",
                    key_numbers=[f"Available Columns: {', '.join(avail_cols) if avail_cols else 'None detected'}"],
                    explanation="To list individual items, the dataset requires a designated Product, Item, or SKU column.",
                    insight="Ensure your dataset contains a 'Product' or 'Item' column to enable SKU-level tracking.",
                    data_limitation="Missing product/item column in uploaded dataset schema."
                ), ["What is our total revenue?", "Show category sales", "What is our average order value?"]

        # 6. Category Analysis
        if "category" in q_lower:
            cats = engine.get_category_wise_sales()
            top_cat = cats[0] if cats else {"category": "N/A", "revenue": 0.0, "quantity": 0}
            top_list = [f"{c['category']}: {currency_symbol}{c['revenue']:,.2f} ({c['quantity']} units)" for c in cats[:4]]
            return format_structured_response(
                direct_answer=f"The leading category is **{top_cat['category']}** with {currency_symbol}{top_cat['revenue']:,.2f} in revenue.",
                key_numbers=top_list,
                explanation="Category breakdown aggregates sales revenue and units across unique merchandise departments.",
                insight=f"Reallocate promotional real estate toward {top_cat['category']} during peak seasonal traffic windows.",
                data_limitation="None - verified from dataset records."
            ), ["Show monthly sales trend", "What is our average order value?"]

        # 7. Sales Growth
        if "growth" in q_lower:
            growth = engine.get_sales_growth()
            growth_items = [f"{g['period']}: {g['growth_percentage']:.2f}% (from {currency_symbol}{g['previous_revenue']:,.2f} to {currency_symbol}{g['revenue']:,.2f})" for g in growth if g.get('previous_revenue', 0) > 0]
            latest = growth_items[-1] if growth_items else "No previous period data available"
            return format_structured_response(
                direct_answer=f"Period-over-period sales growth is tracked across {len(growth)} sequential monthly intervals.",
                key_numbers=growth_items[-3:] if growth_items else ["Insufficient previous periods for growth percentage"],
                explanation="Percentage change is computed comparing each period's verified sales against the previous period.",
                insight="Target sustained month-over-month growth by standardizing customer loyalty and repeat retention programs.",
                data_limitation="None - verified from timeline data."
            ), ["Show monthly sales", "What is our total revenue?"]

        # 8. Monthly / Daily Timeline
        if "monthly" in q_lower or "sales by month" in q_lower:
            months = engine.get_monthly_sales()
            m_items = [f"{m['period']}: {currency_symbol}{m['revenue']:,.2f} ({m['orders']} orders)" for m in months[-5:]]
            return format_structured_response(
                direct_answer=f"Monthly sales tracking encompasses {len(months)} chronological reporting periods.",
                key_numbers=m_items,
                explanation="Aggregates verified net revenue and deduplicated order counts across monthly time buckets.",
                insight="Align staffing and supply orders with recurring monthly peak demand cycles.",
                data_limitation="None - verified from order timestamps."
            ), ["Show daily sales", "What is our average order value?"]

        if "daily" in q_lower or "sales by day" in q_lower:
            days = engine.get_daily_sales()
            d_items = [f"{d['date']}: {currency_symbol}{d['revenue']:,.2f} ({d['orders']} orders)" for d in days[-5:]]
            return format_structured_response(
                direct_answer=f"Daily sales analytics tracked across {len(days)} recorded transaction dates.",
                key_numbers=d_items,
                explanation="Aggregated transaction receipts on individual calendar dates.",
                insight="Identify high-converting days of the week to schedule customer outreach and marketing promotions.",
                data_limitation="None - verified from order timestamps."
            ), ["Show monthly sales", "What is our total revenue?"]

        # 9. AOV & General Revenue
        if "aov" in q_lower or "average order" in q_lower:
            aov = engine.get_average_order_value()
            rev = engine.get_total_revenue()
            return format_structured_response(
                direct_answer=f"Your Average Order Value (AOV) is **{currency_symbol}{aov:,.2f}**.",
                key_numbers=[
                    f"Average Order Value: {currency_symbol}{aov:,.2f}",
                    f"Total Revenue: {currency_symbol}{rev:,.2f}",
                    f"Total Units Sold: {engine.get_total_quantity_sold()}"
                ],
                explanation="Calculated by dividing total net revenue by unique order IDs to avoid double-counting multi-item orders.",
                insight="Introduce cross-sell cart recommendations to lift average transaction size.",
                data_limitation="None - verified without double-counting orders."
            ), ["What is our total revenue?", "Show category sales"]

        if "unit" in q_lower or "quantity" in q_lower:
            units = engine.get_total_quantity_sold()
            return format_structured_response(
                direct_answer=f"A total of **{units:,} units** have been sold across all completed orders.",
                key_numbers=[
                    f"Total Quantity Sold: {units:,} units",
                    f"Total Revenue: {currency_symbol}{engine.get_total_revenue():,.2f}"
                ],
                explanation="Net sum of item quantities accounting for legitimate customer returns and refunds.",
                insight="Forecast upcoming replenishment lead times based on current product unit velocity.",
                data_limitation="None - verified from dataset records."
            ), ["What are the top selling products?", "What is our average order value?"]

        # Default / Total Revenue
        total_rev = engine.get_total_revenue()
        total_qty = engine.get_total_quantity_sold()
        aov_val = engine.get_average_order_value()
        return format_structured_response(
            direct_answer=f"Your total net revenue is **{currency_symbol}{total_rev:,.2f}** across {total_qty:,} units sold.",
            key_numbers=[
                f"Total Revenue: {currency_symbol}{total_rev:,.2f}",
                f"Total Units Sold: {total_qty:,}",
                f"Average Order Value: {currency_symbol}{aov_val:,.2f}",
                f"Total Profit: {currency_symbol}{engine.get_total_profit():,.2f}"
            ],
            explanation="Calculated from all verified dataset transactions after subtracting discounts and return adjustments.",
            insight="Analyze weekly sales run-rates against targets to maintain consistent revenue momentum.",
            data_limitation="None - verified from dataset records."
        ), ["What is our most profitable product?", "Show category sales", "What is our sales growth?"]
