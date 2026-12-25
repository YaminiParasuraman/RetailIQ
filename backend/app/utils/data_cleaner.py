import re
from typing import List, Optional
import pandas as pd
import numpy as np
from backend.app.schemas.dataset import ColumnMeta

# Mapping of semantic roles to column name patterns
ROLE_PATTERNS = {
    "order_id": [r"order_id", r"orderid", r"transaction_id", r"txn_id", r"sale_id", r"invoice"],
    "date": [r"order_date", r"date", r"time", r"timestamp", r"year", r"month", r"day"],
    "discount": [r"discount_amount", r"discount_percent", r"discount_pct", r"discount_rate", r"discount"],
    "unit_price": [r"unit_price", r"unitprice", r"unit_cost", r"price_per", r"item_price"],
    "sales": [r"total_amount", r"total_sales", r"totalsales", r"net_sales", r"gross_sales", r"sales_amount", r"total_price", r"revenue", r"sales", r"amount", r"total"],
    "quantity": [r"qty", r"quantity", r"units", r"volume", r"count", r"items"],
    "product": [r"product_name", r"item_name", r"product", r"item", r"sku", r"description"],
    "category": [r"category", r"department", r"segment", r"group", r"type", r"sub_category"],
    "region": [r"region", r"country", r"state", r"city", r"location", r"territory", r"store"],
    "customer": [r"customer", r"client", r"buyer", r"user_id", r"customer_name"],
    "payment": [r"payment_method", r"payment", r"method", r"payment_type", r"mode"],
    "profit": [r"profit", r"net_profit", r"gross_profit", r"margin"],
}

def detect_column_role(col_name: str, dtype: str) -> Optional[str]:
    """Detect the semantic role of a column based on its name and dtype."""
    name_clean = col_name.strip().lower().replace(" ", "_").replace("-", "_")
    for role, patterns in ROLE_PATTERNS.items():
        for pat in patterns:
            if re.search(pat, name_clean):
                return role
    # Fallback: infer by dtype if name is ambiguous
    if "datetime" in dtype:
        return "date"
    return None

def analyze_columns(df: pd.DataFrame) -> List[ColumnMeta]:
    """Create ColumnMeta objects describing each column in the DataFrame."""
    columns_meta: List[ColumnMeta] = []
    for col in df.columns:
        series = df[col]
        dtype_str = str(series.dtype)
        role = detect_column_role(str(col), dtype_str)
        non_null = int(series.count())
        null_count = int(series.isna().sum())
        unique_cnt = int(series.nunique(dropna=True))
        columns_meta.append(
            ColumnMeta(
                name=str(col),
                dtype=dtype_str,
                non_null_count=non_null,
                null_count=null_count,
                unique_count=unique_cnt,
                detected_role=role,
            )
        )
    return columns_meta

def standardize_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    """Clean column names and attempt standard type conversions for analytics."""
    df_clean = df.copy()
    # Trim whitespace in string columns
    for col in df_clean.select_dtypes(include=["object"]).columns:
        df_clean[col] = df_clean[col].astype(str).str.strip()
    # Convert dates and numeric fields based on detected role
    for col in df_clean.columns:
        role = detect_column_role(str(col), str(df_clean[col].dtype))
        if role == "date":
            try:
                df_clean[col] = pd.to_datetime(df_clean[col], errors="ignore")
            except Exception:
                pass
        elif role in ["sales", "quantity"]:
            if df_clean[col].dtype == object:
                cleaned = (
                    df_clean[col]
                    .astype(str)
                    .str.replace("$", "", regex=False)
                    .str.replace(",", "", regex=False)
                    .str.replace("₹", "", regex=False)
                    .str.replace("€", "", regex=False)
                    .str.strip()
                )
                df_clean[col] = pd.to_numeric(cleaned, errors="coerce").fillna(0)
    return df_clean
