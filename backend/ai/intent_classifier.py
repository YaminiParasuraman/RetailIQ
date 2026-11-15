"""RetailIQ Question Intent Understanding & Routing System.

Analyzes every user question before generating an answer:
1. Classifies into 12 core intent categories.
2. Extracts domain entities (products, categories, date ranges, metrics).
3. Identifies required dataset columns.
4. Detects ambiguous questions and prompts for clarification.
5. Routes queries to the appropriate engine:
   - "Python/SQL" for deterministic numeric calculations.
   - "RAG" for contextual or textual document retrieval.
   - "General AI" for retail conceptual explanations.
   - "Clarification" for ambiguous queries.
   - "Unsupported" for out-of-scope non-retail questions.
"""

from enum import Enum
import re
from typing import Dict, Any, List, Optional, Tuple, Set
import pandas as pd
from pydantic import BaseModel, Field


class IntentCategory(str, Enum):
    REVENUE_ANALYSIS = "Revenue analysis"
    PROFIT_ANALYSIS = "Profit analysis"
    PRODUCT_ANALYSIS = "Product analysis"
    CATEGORY_ANALYSIS = "Category analysis"
    CUSTOMER_ANALYSIS = "Customer analysis"
    DATE_BASED_ANALYSIS = "Date-based analysis"
    COMPARISON = "Comparison"
    TREND_ANALYSIS = "Trend analysis"
    DATASET_INFORMATION = "Dataset information"
    INVENTORY_ANALYSIS = "Inventory analysis"
    GENERAL_RETAIL_EXPLANATION = "General retail explanation"
    UNSUPPORTED = "Unsupported questions"


class RoutingDestination(str, Enum):
    PYTHON_SQL = "Python/SQL"
    RAG = "RAG"
    CLARIFICATION = "Clarification"
    GENERAL_AI = "General AI"
    UNSUPPORTED = "Unsupported"


class ExtractedEntities(BaseModel):
    products: List[str] = Field(default_factory=list)
    categories: List[str] = Field(default_factory=list)
    date_ranges: List[str] = Field(default_factory=list)
    metrics: List[str] = Field(default_factory=list)
    comparison_targets: List[str] = Field(default_factory=list)


class IntentAnalysisResult(BaseModel):
    intent: str
    confidence: float = 1.0
    routing_destination: str
    extracted_entities: ExtractedEntities
    required_columns: List[str] = Field(default_factory=list)
    is_ambiguous: bool = False
    clarification_prompt: Optional[str] = None


class IntentClassifier:
    """Intelligent NLP Intent Classifier & Entity Extractor for Retail Queries."""

    # Out-of-scope / unsupported patterns
    UNSUPPORTED_PATTERNS = [
        r"\b(weather|temperature|forecast for tomorrow|rain|snow)\b",
        r"\b(capital of|president of|who is the prime minister|who wrote|movie|song|actor|actress)\b",
        r"\b(joke|recipe|poem|sports score|football|cricket|basketball|astrology|horoscope)\b",
        r"\b(write a code in c\+\+|python code to reverse a linked list)\b",
    ]

    # General retail concepts (educational / conceptual)
    GENERAL_CONCEPT_PATTERNS = [
        r"\b(what is|explain|define|how does|meaning of)\b.*\b(fifo|lifo|aov|cogs|ebitda|gross margin|cross-selling|upselling|markdown|dead stock|safety stock|reorder point|omnichannel|shrinkage)\b",
        r"\b(difference between|compare)\b.*\b(gross margin and net margin|fifo and lifo|markup and margin)\b"
    ]

    # Dataset info patterns
    DATASET_INFO_PATTERNS = [
        r"\b(how many (rows|columns|records|entries)|dataset (name|size|columns|shape|info|summary)|list (the )?columns)\b",
        r"\b(what columns|what features|file name|dataset overview)\b"
    ]

    MONTH_NAMES = [
        "january", "february", "march", "april", "may", "june",
        "july", "august", "september", "october", "november", "december",
        "jan", "feb", "mar", "apr", "jun", "jul", "aug", "sep", "oct", "nov", "dec"
    ]

    @classmethod
    def classify(cls, question: str, df: Optional[pd.DataFrame] = None) -> IntentAnalysisResult:
        """Classify a question and extract its parameters and routing target."""
        q_raw = question.strip()
        q_lower = q_raw.lower()

        # 1. Check if ambiguous first
        is_ambiguous, clarification_prompt = cls._check_ambiguity(q_lower, df)
        if is_ambiguous:
            return IntentAnalysisResult(
                intent="Ambiguous question",
                confidence=0.5,
                routing_destination=RoutingDestination.CLARIFICATION.value,
                extracted_entities=ExtractedEntities(),
                required_columns=[],
                is_ambiguous=True,
                clarification_prompt=clarification_prompt
            )

        # 2. Check for unsupported / out-of-scope questions
        for pattern in cls.UNSUPPORTED_PATTERNS:
            if re.search(pattern, q_lower):
                return IntentAnalysisResult(
                    intent=IntentCategory.UNSUPPORTED.value,
                    confidence=0.95,
                    routing_destination=RoutingDestination.UNSUPPORTED.value,
                    extracted_entities=ExtractedEntities(),
                    required_columns=[],
                    is_ambiguous=False,
                    clarification_prompt=None
                )

        # 3. Check for general retail explanation
        for pattern in cls.GENERAL_CONCEPT_PATTERNS:
            if re.search(pattern, q_lower):
                return IntentAnalysisResult(
                    intent=IntentCategory.GENERAL_RETAIL_EXPLANATION.value,
                    confidence=0.9,
                    routing_destination=RoutingDestination.GENERAL_AI.value,
                    extracted_entities=ExtractedEntities(),
                    required_columns=[],
                    is_ambiguous=False,
                    clarification_prompt=None
                )

        # 4. Check dataset information queries
        for pattern in cls.DATASET_INFO_PATTERNS:
            if re.search(pattern, q_lower):
                return IntentAnalysisResult(
                    intent=IntentCategory.DATASET_INFORMATION.value,
                    confidence=0.95,
                    routing_destination=RoutingDestination.PYTHON_SQL.value,
                    extracted_entities=ExtractedEntities(),
                    required_columns=[],
                    is_ambiguous=False,
                    clarification_prompt=None
                )

        # 5. Extract Entities
        entities = cls._extract_entities(q_raw, df)

        # 6. Classify Retail Analytics Intents
        intent, required_cols, routing = cls._determine_intent(q_lower, entities, df)

        return IntentAnalysisResult(
            intent=intent.value if isinstance(intent, IntentCategory) else str(intent),
            confidence=0.92,
            routing_destination=routing.value if isinstance(routing, RoutingDestination) else str(routing),
            extracted_entities=entities,
            required_columns=required_cols,
            is_ambiguous=False,
            clarification_prompt=None
        )

    @classmethod
    def _check_ambiguity(cls, q_lower: str, df: Optional[pd.DataFrame] = None) -> Tuple[bool, Optional[str]]:
        """Identify overly vague or ambiguous questions requiring clarification."""
        q_cleaned = re.sub(r"[^\w\s]", "", q_lower).strip()
        tokens = q_cleaned.split()

        # Extremely short or vague queries
        if len(tokens) <= 1 and q_cleaned not in ["revenue", "profit", "sales", "kpis"]:
            return True, "Could you please specify what metric or product you are interested in analyzing?"

        # Pronouns without reference
        vague_phrases = [
            "how is it doing", "how are they doing", "what about it",
            "is it good", "tell me about it", "how did they perform",
            "compare them", "which one is better", "give me the data"
        ]
        for phrase in vague_phrases:
            if phrase in q_cleaned:
                return True, "Your question seems to refer to an item or metric that wasn't specified. Could you clarify which product, category, or date range you are referring to?"

        # "Sales" or "Performance" without any context or metric qualifier
        if q_cleaned in ["tell me about sales", "how are sales", "show performance", "what is the performance"]:
            return True, "Could you please clarify whether you'd like to see total revenue, monthly sales trends, or performance broken down by product or category?"

        return False, None

    @classmethod
    def _extract_entities(cls, question: str, df: Optional[pd.DataFrame] = None) -> ExtractedEntities:
        """Extract products, categories, date ranges, and comparison targets."""
        q_lower = question.lower()
        extracted_prods: List[str] = []
        extracted_cats: List[str] = []
        extracted_dates: List[str] = []
        extracted_metrics: List[str] = []
        comparison_targets: List[str] = []

        # A. Date Extraction (Months, Years, Date Ranges)
        for m in cls.MONTH_NAMES:
            pattern = rf"\b{m}\b"
            if re.search(pattern, q_lower):
                extracted_dates.append(m.capitalize())

        # Match years e.g., 2021, 2022, 2023, 2024, 2025
        years = re.findall(r"\b(20[1-2][0-9])\b", q_lower)
        extracted_dates.extend(years)

        # Match specific ISO dates YYYY-MM-DD
        iso_dates = re.findall(r"\b\d{4}-\d{2}-\d{2}\b", question)
        extracted_dates.extend(iso_dates)

        if any(w in q_lower for w in ["daily", "day-wise", "today"]):
            extracted_dates.append("Daily")
        if any(w in q_lower for w in ["monthly", "month-wise"]):
            extracted_dates.append("Monthly")

        # B. Metrics Extraction
        metric_keywords = {
            "revenue": ["revenue", "sales", "turnover", "total amount"],
            "profit": ["profit", "net profit", "gross profit", "margin"],
            "cost": ["cost", "cogs", "expense"],
            "quantity": ["quantity", "volume", "units", "items sold"],
            "aov": ["aov", "average order value", "average order"],
            "growth": ["growth", "growth rate", "percentage increase"]
        }
        for metric, kws in metric_keywords.items():
            if any(kw in q_lower for kw in kws):
                extracted_metrics.append(metric)

        # C. Product & Category Extraction from DataFrame (if available)
        if df is not None and not df.empty:
            # Look for product column
            prod_cols = [c for c in df.columns if any(p in str(c).lower() for p in ["product", "item", "sku", "description"])]
            if prod_cols:
                prod_col = prod_cols[0]
                unique_prods = df[prod_col].dropna().astype(str).unique()
                for prod in unique_prods:
                    if len(prod) > 2 and prod.lower() in q_lower:
                        extracted_prods.append(str(prod))

            # Look for category column
            cat_cols = [c for c in df.columns if any(p in str(c).lower() for p in ["category", "dept", "department", "segment"])]
            if cat_cols:
                cat_col = cat_cols[0]
                unique_cats = df[cat_col].dropna().astype(str).unique()
                for cat in unique_cats:
                    if len(cat) > 2 and cat.lower() in q_lower:
                        extracted_cats.append(str(cat))

        # D. Generic regex extraction if DataFrame entities not found
        if not extracted_prods:
            # Quoted terms e.g. "iPhone", 'Coffee'
            quoted = re.findall(r"['\"]([^'\"]+)['\"]", question)
            extracted_prods.extend(quoted)

        # E. Comparison targets
        comp_match = re.search(r"compare\s+([a-zA-Z0-9\s]+)\s+(?:and|with|to)\s+([a-zA-Z0-9\s]+)", q_lower)
        if comp_match:
            target1 = comp_match.group(1).strip()
            target2 = comp_match.group(2).strip()
            # Clean conjunctions
            target1 = re.sub(r"\b(sales|revenue|the)\b", "", target1).strip()
            target2 = re.sub(r"\b(sales|revenue|the)\b", "", target2).strip()
            if target1 and target2:
                comparison_targets.extend([target1.capitalize(), target2.capitalize()])

        return ExtractedEntities(
            products=list(set(extracted_prods)),
            categories=list(set(extracted_cats)),
            date_ranges=list(set(extracted_dates)),
            metrics=list(set(extracted_metrics)),
            comparison_targets=comparison_targets
        )

    @classmethod
    def _determine_intent(
        cls,
        q_lower: str,
        entities: ExtractedEntities,
        df: Optional[pd.DataFrame] = None
    ) -> Tuple[IntentCategory, List[str], RoutingDestination]:
        """Map extracted entities and sentence syntax to intent, columns, and routing destination."""

        # 1. Comparison Intent
        if any(w in q_lower for w in ["compare", "comparison", "difference between", "versus", "vs", "better than"]):
            req_cols = ["sales_amount", "order_date"]
            if any(m in q_lower for m in cls.MONTH_NAMES) or any(w in q_lower for w in ["month", "quarter", "year", "date"]):
                intent = "Date comparison"
            elif any(w in q_lower for w in ["product", "item"]) or entities.products:
                req_cols.append("product_name")
                intent = "Product comparison"
            elif any(w in q_lower for w in ["category", "dept"]) or entities.categories:
                req_cols.append("category")
                intent = "Category comparison"
            else:
                intent = IntentCategory.COMPARISON.value
            return intent, req_cols, RoutingDestination.PYTHON_SQL

        # 2. Trend Analysis Intent
        if any(w in q_lower for w in ["trend", "spikes", "pattern", "seasonality", "over time", "sales trajectory", "forecast", "growth over time"]):
            return IntentCategory.TREND_ANALYSIS, ["order_date", "sales_amount"], RoutingDestination.PYTHON_SQL

        # 3. Inventory Analysis Intent
        if any(w in q_lower for w in ["inventory", "stock", "out of stock", "reorder", "dead stock", "safety stock", "warehouse"]):
            return IntentCategory.INVENTORY_ANALYSIS, ["quantity", "product_name"], RoutingDestination.PYTHON_SQL

        # 4. Customer Analysis Intent
        if any(w in q_lower for w in ["customer", "client", "buyer", "shopper", "clv", "customer lifetime", "repeat customer"]):
            return IntentCategory.CUSTOMER_ANALYSIS, ["customer_name", "sales_amount", "order_id"], RoutingDestination.PYTHON_SQL

        # 5. Profit Analysis Intent (including product profit)
        if any(w in q_lower for w in ["profit", "profitability", "margin", "profitable", "net income"]):
            req_cols = ["profit", "sales_amount", "cost"]
            if entities.products or "product" in q_lower:
                req_cols.append("product_name")
                intent = "Product profit analysis"
            else:
                intent = IntentCategory.PROFIT_ANALYSIS.value
            return intent, req_cols, RoutingDestination.PYTHON_SQL

        # 6. Category Analysis Intent
        if any(w in q_lower for w in ["category", "categories", "department", "segment", "product line"]) or entities.categories:
            return IntentCategory.CATEGORY_ANALYSIS, ["category", "sales_amount", "quantity"], RoutingDestination.PYTHON_SQL

        # 7. Product Analysis Intent
        if any(w in q_lower for w in ["product", "item", "sku", "best selling", "worst selling", "top seller", "lowest seller", "unit price"]) or entities.products:
            return IntentCategory.PRODUCT_ANALYSIS, ["product_name", "sales_amount", "quantity"], RoutingDestination.PYTHON_SQL

        # 8. Date-based Analysis Intent
        if entities.date_ranges or any(w in q_lower for w in ["monthly", "daily", "quarterly", "annual", "yesterday", "january", "february"]):
            return IntentCategory.DATE_BASED_ANALYSIS, ["order_date", "sales_amount"], RoutingDestination.PYTHON_SQL

        # 9. Revenue Analysis Intent (Fallback for general monetary and volume queries)
        if any(w in q_lower for w in ["revenue", "sales", "total sales", "turnover", "aov", "average order", "quantity", "units sold"]):
            return IntentCategory.REVENUE_ANALYSIS, ["sales_amount", "quantity", "order_id"], RoutingDestination.PYTHON_SQL

        # Contextual question fallback -> RAG
        return IntentCategory.DATASET_INFORMATION, ["columns", "notes"], RoutingDestination.RAG
