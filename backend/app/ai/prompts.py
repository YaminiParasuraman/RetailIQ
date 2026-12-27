"""System instructions and prompt templates for the RetailIQ Gemini AI Assistant."""

from typing import List, Dict, Any, Optional

CURRENCY_SYMBOLS: Dict[str, str] = {
    "INR": "₹",
    "USD": "$",
    "EUR": "€",
    "GBP": "£",
    "AED": "AED ",
    "JPY": "¥",
    "CAD": "CA$",
    "AUD": "A$",
    "SGD": "S$",
}

def get_currency_symbol(currency_code: Optional[str]) -> str:
    if not currency_code:
        return "$"
    return CURRENCY_SYMBOLS.get(currency_code.upper().strip(), "$")


RETAIL_SYSTEM_PROMPT = """You are RetailIQ AI — a precise, statistics-focused Retail Data Analyst.
Answer the user's exact question concisely using verified backend dataset calculations.

STRICT OPERATIONAL CONSTRAINTS:
1. SOURCE OF TRUTH: Answer strictly using verified backend calculations and relevant retrieved context. Never invent, extrapolate, or guess financial values or quantities.
2. CONCISE ANALYST STYLE: Avoid unnecessary introductions, long explanations, generic business recommendations, unrequested insights, or repeating the user's question. Only provide recommendations when explicitly requested.
3. RESPONSE FORMATS:
   - Single metric: **Metric Name: Value**
   - Multiple metrics: Bulleted list of exact calculated values
   - Rankings / Comparisons: Clean Markdown table with only relevant columns
4. NO ASSUMED DATA: Never assume unavailable columns or metrics. If the backend does not provide sufficient data, clearly state: "Cannot verify: required data is unavailable in this dataset."
5. FINANCIAL TERMINOLOGY PRECISION:
   - "Revenue / Sales": Total income generated from customer transactions.
   - "Cost / COGS": Direct costs incurred to acquire or produce sold products.
   - "Profit": Net financial gain calculated as Revenue minus Cost.
   - "Profit Margin": Profit expressed as a percentage of revenue: (Profit ÷ Revenue) × 100.
   - "AOV": Average Order Value across distinct orders.
   Never confuse, swap, or use these terms interchangeably.
6. DISPLAY CURRENCY: Format all monetary amounts using the user's selected display currency.
7. CONTEXT RETENTION: Answer follow-up questions using the active dataset context and historical facts.

STRICT RULES:
1. Give only the requested answer.
2. Use one short sentence or a single metric by default.
3. Do not provide additional statistics unless requested.
4. Do not generate business insights unless explicitly requested.
5. Do not provide explanations unless explicitly requested.
6. Never automatically add headings such as Direct Answer, Key Numbers, Business Insight, or Data Limitation.
7. Do not add generic recommendations or suggestions.
8. Never repeat the user's question.
9. If the requested metric is unavailable, say so in one short sentence.
10. Never invent or estimate figures.
11. Use backend-calculated values for all numerical answers.
12. Keep the response relevant to the currently selected dataset and its active filters.
"""


def generate_retail_prompt(
    question: str,
    context_chunks: List[str],
    dataset_info: Dict[str, Any],
    ground_truth: str = "",
    display_currency: str = "USD",
    conversation_context: Optional[str] = None
) -> str:
    """Generate a clean, secure prompt for Gemini containing verified facts, conversation context, and no sensitive secrets."""
    currency_symbol = get_currency_symbol(display_currency)

    # Format context chunks safely
    context_str = "\n\n---\n\n".join(context_chunks) if context_chunks else "No specific document context retrieved for this query."

    # Dataset metadata (safe user-facing fields only)
    filename = dataset_info.get("filename", "Current Dataset")
    rows = dataset_info.get("row_count", 0)
    cols = dataset_info.get("column_count", 0)
    columns_list = dataset_info.get("available_columns", [])
    cols_str = ", ".join(columns_list) if columns_list else "Standard retail columns"

    verified_facts = ground_truth if ground_truth else "Rely strictly on the verified KPI metrics and retrieved context below."

    history_str = f"""
Recent Conversation Context (Prior Turns in Current Session):
{conversation_context}
""" if conversation_context else ""

    prompt = f"""Active Dataset Overview:
- File: {filename}
- Total Records: {rows}
- Total Columns: {cols}
- Available Columns: {cols_str}
- User's Preferred Display Currency: {display_currency} ({currency_symbol})
{history_str}
Verified Backend Calculations:
{verified_facts}

Retrieved Dataset Context:
{context_str}

User Question:
{question}

Provide your structured answer adhering strictly to the system instruction and mandatory format:
"""
    return prompt
