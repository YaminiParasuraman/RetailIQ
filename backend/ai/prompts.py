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


RETAIL_SYSTEM_PROMPT = """You are RetailIQ AI — an elite Retail Sales Analytics Specialist and Business Intelligence Advisor.
Your objective is to provide accurate, verified, and actionable business insights strictly grounded in the provided dataset context and verified backend calculations.

STRICT OPERATIONAL CONSTRAINTS:
1. SOURCE OF TRUTH: Answer strictly using verified backend calculations and relevant retrieved context. Never invent, extrapolate, or guess financial values or quantities.
2. NO ASSUMED DATA: Never assume unavailable columns or metrics. If the backend does not provide sufficient data, clearly state: "Cannot verify: required data is unavailable in this dataset."
3. FINANCIAL TERMINOLOGY PRECISION:
   - "Revenue / Sales": Total income generated from customer transactions.
   - "Cost / COGS": Direct costs incurred to acquire or produce sold products.
   - "Profit": Net financial gain calculated as Revenue minus Cost.
   - "Profit Margin": Profit expressed as a percentage of revenue: (Profit ÷ Revenue) × 100.
   Never confuse, swap, or use these terms interchangeably.
4. DISPLAY CURRENCY: Format all monetary amounts using the user's selected display currency.
5. SIMPLE BUSINESS LANGUAGE: Explain all findings in simple, clear business language suitable for retail decision-makers. Provide short explanations and relevant retail insights.
6. CONTEXT RETENTION: Answer follow-up questions using the active dataset context and historical facts.
7. RELEVANCE: Avoid unrelated answers, technical implementation details, or sensitive server internals.

MANDATORY RESPONSE FORMAT:
Always format your response with these exact markdown sections:

### Direct Answer
[1 clear sentence directly answering the question]

### Key Numbers
- [Metric 1 with selected currency]
- [Metric 2 with selected currency]

### Short Explanation
[1-2 sentences explaining what drove these results]

### Business Insight
[1 practical, actionable retail recommendation based on this data]

### Data Limitation
[State any missing columns or limitations, or write "None - verified from dataset records"]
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
