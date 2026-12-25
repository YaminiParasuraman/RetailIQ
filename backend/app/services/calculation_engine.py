"""Retail Analytics Calculation Engine for RetailIQ.

Provides reusable, robust, and verified calculation functions for:
1. Total revenue
2. Total cost
3. Total profit
4. Profit margin
5. Average order value (avoiding double-counting orders)
6. Total quantity sold (handling returns and refunds)
7. Best-selling product
8. Lowest-selling product
9. Most profitable product
10. Least profitable product
11. Category-wise sales
12. Monthly sales
13. Daily sales
14. Customer-wise sales
15. Sales growth (percentage growth period-over-period)

Designed to work dynamically with Pandas DataFrames and SQLAlchemy dataset records.
"""

from decimal import Decimal, ROUND_HALF_UP
import re
from typing import Dict, Any, List, Optional, Tuple, Union
import pandas as pd
import numpy as np
from sqlalchemy.orm import Session
from pathlib import Path


def _to_decimal(val: Any) -> Decimal:
    """Convert float or string to Decimal safely."""
    try:
        if val is None or pd.isna(val):
            return Decimal("0.00")
        # Strip common formatting
        cleaned = re.sub(r"[^\d.-]", "", str(val))
        if not cleaned or cleaned == "-":
            return Decimal("0.00")
        return Decimal(cleaned)
    except Exception:
        return Decimal("0.00")


def _round_currency(val: Union[float, Decimal, int]) -> float:
    """Round to 2 decimal places using half-up rounding."""
    if isinstance(val, (int, float)):
        d = Decimal(str(round(val, 4)))
    else:
        d = val
    return float(d.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


class ColumnRoleDetector:
    """Dynamically detects column roles in retail sales datasets."""

    ROLE_PATTERNS = {
        "order_id": [
            r"order_?id", r"transaction_?id", r"txn_?id", r"invoice_?no",
            r"invoice_?number", r"invoice", r"sale_?id", r"receipt_?id"
        ],
        "date": [
            r"order_?date", r"invoice_?date", r"trans_?date", r"sale_?date",
            r"timestamp", r"^date$", r"transaction_?time", r"datetime"
        ],
        "explicit_gross": [
            r"gross_?sales", r"gross_?revenue", r"gross_?amount"
        ],
        "net_sales": [
            r"net_?sales", r"net_?amount", r"net_?revenue", r"^revenue$"
        ],
        "sales_general": [
            r"total_?amount", r"total_?sales", r"totalsales", r"sales_?amount",
            r"line_?total", r"item_?total", r"^amount$", r"^sales$", r"^total$", r"price_?total"
        ],
        "cost": [
            r"total_?cost", r"cogs", r"cost_?amount", r"cost_?price",
            r"purchase_?cost", r"^cost$"
        ],
        "profit": [
            r"net_?profit", r"gross_?profit", r"profit_?amount", r"^profit$", r"^margin_?amount$"
        ],
        "quantity": [
            r"units?_?sold", r"quantity", r"^qty$", r"item_?count", r"volume", r"^units?$"
        ],
        "unit_price": [
            r"unit_?price", r"selling_?price", r"price_?per_?unit", r"item_?price", r"^price$"
        ],
        "unit_cost": [
            r"unit_?cost", r"cost_?per_?unit", r"item_?cost", r"buying_?price"
        ],
        "discount": [
            r"discount_?amount", r"discount_?value", r"^discount$", r"rebate", r"markdown"
        ],
        "tax": [
            r"tax_?amount", r"^tax$", r"^vat$", r"^gst$"
        ],
        "product": [
            r"product_?name", r"item_?name", r"product_?description", r"^product$",
            r"^item$", r"^sku$", r"^description$"
        ],
        "category": [
            r"category_?name", r"^category$", r"sub_?category", r"department",
            r"product_?category", r"segment", r"item_?group"
        ],
        "customer": [
            r"customer_?name", r"customer_?id", r"^customer$", r"client_?name",
            r"^client$", r"buyer_?name", r"^buyer$", r"user_?id"
        ],
        "return_flag": [
            r"return_?status", r"is_?return", r"return_?flag", r"refund_?status", r"^status$"
        ],
    }

    @classmethod
    def detect_column(cls, df: pd.DataFrame, role: str) -> Optional[str]:
        """Detect a column matching a specific role."""
        patterns = cls.ROLE_PATTERNS.get(role, [])
        cols = list(df.columns)

        # 1. Exact or regex match
        for col in cols:
            col_str = str(col).strip().lower().replace(" ", "_").replace("-", "_")
            for pat in patterns:
                if re.search(pat, col_str):
                    return col

        return None

    @classmethod
    def detect_all_roles(cls, df: pd.DataFrame) -> Dict[str, Optional[str]]:
        """Detect all roles in the DataFrame."""
        result: Dict[str, Optional[str]] = {}
        # Priority order
        for role in cls.ROLE_PATTERNS.keys():
            result[role] = cls.detect_column(df, role)
        return result


class RetailCalculationEngine:
    """Core calculation engine for retail analytics.

    Operates deterministically on pandas DataFrames, handling:
    - Multiple datasets
    - Variable column naming conventions
    - Discounts, taxes, refunds, and returns
    - Non-duplicated order counting
    - Missing value safety
    """

    def __init__(self, df: pd.DataFrame):
        self.raw_df = df.copy()
        self.prepared_df, self.roles = self._prepare_data(df)

    @classmethod
    def from_dataset_id(cls, dataset_id: int, db: Session) -> "RetailCalculationEngine":
        """Factory method to instantiate engine from database record using SQLAlchemy."""
        from backend.app.models.dataset import DatasetModel
        from backend.app.utils.file_handler import load_dataframe_from_path

        dataset = db.query(DatasetModel).filter(DatasetModel.id == dataset_id).first()
        if not dataset:
            raise ValueError(f"Dataset with ID {dataset_id} not found in database.")

        file_path = Path(dataset.file_path)
        if not file_path.exists():
            from backend.app.core.config import DATA_DIR
            file_path = DATA_DIR / file_path.name
            if not file_path.exists():
                raise FileNotFoundError(f"Dataset file missing on disk: {dataset.file_path}")

        df = load_dataframe_from_path(file_path)
        return cls(df)

    def _prepare_data(self, df: pd.DataFrame) -> Tuple[pd.DataFrame, Dict[str, Optional[str]]]:
        """Clean data and compute canonical working columns."""
        df_work = df.copy()
        roles = ColumnRoleDetector.detect_all_roles(df_work)

        # Helper to convert text columns with currency / commas to float
        def clean_num_series(col_name: Optional[str]) -> pd.Series:
            if not col_name or col_name not in df_work.columns:
                return pd.Series(0.0, index=df_work.index, dtype=float)
            s = df_work[col_name]
            if pd.api.types.is_numeric_dtype(s):
                return pd.to_numeric(s, errors="coerce").fillna(0.0)
            cleaned = s.astype(str).str.replace(r"[^\d.-]", "", regex=True)
            return pd.to_numeric(cleaned, errors="coerce").fillna(0.0)

        # Quantity
        qty_col = roles.get("quantity")
        df_work["_qty"] = clean_num_series(qty_col) if qty_col else 1.0

        # Unit Price & Unit Cost
        unit_price_col = roles.get("unit_price")
        unit_cost_col = roles.get("unit_cost")
        df_work["_unit_price"] = clean_num_series(unit_price_col) if unit_price_col else 0.0
        df_work["_unit_cost"] = clean_num_series(unit_cost_col) if unit_cost_col else 0.0

        # Discounts & Taxes
        discount_col = roles.get("discount")
        tax_col = roles.get("tax")
        df_work["_discount"] = clean_num_series(discount_col) if discount_col else 0.0
        df_work["_tax"] = clean_num_series(tax_col) if tax_col else 0.0

        # Return / Refund Status detection
        return_col = roles.get("return_flag")
        if return_col and return_col in df_work.columns:
            status_str = df_work[return_col].astype(str).str.lower()
            is_return = status_str.str.contains(r"refund|return|cancelled|canceled|returned")
        else:
            is_return = pd.Series(False, index=df_work.index)

        # Revenue resolution:
        # Check net_sales first, then gross_sales, then sales_general, then unit_price * qty
        sales_col = roles.get("net_sales") or roles.get("explicit_gross") or roles.get("sales_general")
        if sales_col and sales_col in df_work.columns:
            base_sales = clean_num_series(sales_col)
            # If sales_col was explicitly gross and we have a separate discount col, subtract it
            if sales_col == roles.get("explicit_gross") and discount_col:
                base_sales = base_sales - df_work["_discount"]
            # If tax should be added to reach gross/net total when tax is separate
            # (Keep base_sales as total transaction revenue)
            df_work["_revenue"] = base_sales
        elif unit_price_col and qty_col:
            df_work["_revenue"] = (df_work["_unit_price"] * df_work["_qty"]) - df_work["_discount"] + df_work["_tax"]
        else:
            # Fallback: check any numeric column that has largest positive sums
            numeric_cols = df_work.select_dtypes(include=[np.number]).columns
            if len(numeric_cols) > 0:
                df_work["_revenue"] = df_work[numeric_cols[0]].fillna(0.0)
            else:
                df_work["_revenue"] = 0.0

        # Adjust for return flag: if flagged as return but revenue is positive, flip to negative
        mask_flip = is_return & (df_work["_revenue"] > 0)
        df_work.loc[mask_flip, "_revenue"] = -df_work.loc[mask_flip, "_revenue"]
        mask_qty_flip = is_return & (df_work["_qty"] > 0)
        df_work.loc[mask_qty_flip, "_qty"] = -df_work.loc[mask_qty_flip, "_qty"]

        # Cost resolution
        cost_col = roles.get("cost")
        if cost_col and cost_col in df_work.columns:
            df_work["_cost"] = clean_num_series(cost_col)
        elif unit_cost_col and qty_col:
            df_work["_cost"] = df_work["_unit_cost"] * df_work["_qty"].abs()
        else:
            df_work["_cost"] = 0.0

        # Profit resolution
        profit_col = roles.get("profit")
        if profit_col and profit_col in df_work.columns:
            df_work["_profit"] = clean_num_series(profit_col)
        else:
            # Profit = Revenue - Cost
            df_work["_profit"] = df_work["_revenue"] - df_work["_cost"]

        return df_work, roles

    # -------------------------------------------------------------
    # 1. Total Revenue
    # -------------------------------------------------------------
    def get_total_revenue(self) -> float:
        """Calculate total net revenue across the dataset."""
        if self.prepared_df.empty or "_revenue" not in self.prepared_df.columns:
            return 0.0
        val = self.prepared_df["_revenue"].sum()
        return _round_currency(val)

    # -------------------------------------------------------------
    # 2. Total Cost
    # -------------------------------------------------------------
    def get_total_cost(self) -> float:
        """Calculate total cost across the dataset."""
        if self.prepared_df.empty or "_cost" not in self.prepared_df.columns:
            return 0.0
        val = self.prepared_df["_cost"].sum()
        return _round_currency(val)

    # -------------------------------------------------------------
    # 3. Total Profit
    # -------------------------------------------------------------
    def get_total_profit(self) -> float:
        """Calculate total profit across the dataset."""
        if self.prepared_df.empty or "_profit" not in self.prepared_df.columns:
            return 0.0
        val = self.prepared_df["_profit"].sum()
        return _round_currency(val)

    # -------------------------------------------------------------
    # 4. Profit Margin
    # -------------------------------------------------------------
    def get_profit_margin(self) -> float:
        """Calculate overall profit margin percentage: (Profit / Revenue) * 100."""
        revenue = self.get_total_revenue()
        if revenue == 0.0:
            return 0.0
        profit = self.get_total_profit()
        margin = (profit / revenue) * 100.0
        return _round_currency(margin)

    # -------------------------------------------------------------
    # 5. Average Order Value (AOV)
    # -------------------------------------------------------------
    def get_average_order_value(self) -> float:
        """Calculate AOV avoiding double-counting multi-item orders."""
        if self.prepared_df.empty:
            return 0.0

        order_col = self.roles.get("order_id")
        total_revenue = self.get_total_revenue()

        if order_col and order_col in self.prepared_df.columns:
            valid_orders = self.prepared_df[order_col].dropna().astype(str).str.strip()
            unique_orders_count = valid_orders[valid_orders != ""].nunique()
            if unique_orders_count > 0:
                return _round_currency(total_revenue / unique_orders_count)

        # Fallback to total rows
        total_rows = len(self.prepared_df)
        if total_rows > 0:
            return _round_currency(total_revenue / total_rows)
        return 0.0

    # -------------------------------------------------------------
    # 6. Total Quantity Sold
    # -------------------------------------------------------------
    def get_total_quantity_sold(self) -> Union[int, float]:
        """Calculate total net quantity sold, accounting for refunds/returns."""
        if self.prepared_df.empty or "_qty" not in self.prepared_df.columns:
            return 0
        total_qty = self.prepared_df["_qty"].sum()
        # If integer-equivalent, return int
        if float(total_qty).is_integer():
            return int(total_qty)
        return _round_currency(total_qty)

    # -------------------------------------------------------------
    # 7. Best-Selling Product
    # -------------------------------------------------------------
    def get_best_selling_product(self, by: str = "revenue") -> Dict[str, Any]:
        """Identify top-performing product by revenue or quantity."""
        prod_col = self.roles.get("product")
        if not prod_col or prod_col not in self.prepared_df.columns or self.prepared_df.empty:
            return {"product": "N/A", "revenue": 0.0, "quantity": 0}

        sort_field = "_revenue" if by == "revenue" else "_qty"
        grouped = self.prepared_df.groupby(prod_col, as_index=False).agg({
            "_revenue": "sum",
            "_qty": "sum"
        }).sort_values(by=sort_field, ascending=False)

        if grouped.empty:
            return {"product": "N/A", "revenue": 0.0, "quantity": 0}

        top = grouped.iloc[0]
        return {
            "product": str(top[prod_col]),
            "revenue": _round_currency(top["_revenue"]),
            "quantity": int(top["_qty"]) if float(top["_qty"]).is_integer() else _round_currency(top["_qty"])
        }

    # -------------------------------------------------------------
    # 8. Lowest-Selling Product
    # -------------------------------------------------------------
    def get_lowest_selling_product(self, by: str = "revenue") -> Dict[str, Any]:
        """Identify the lowest-performing product by revenue or quantity."""
        prod_col = self.roles.get("product")
        if not prod_col or prod_col not in self.prepared_df.columns or self.prepared_df.empty:
            return {"product": "N/A", "revenue": 0.0, "quantity": 0}

        sort_field = "_revenue" if by == "revenue" else "_qty"
        grouped = self.prepared_df.groupby(prod_col, as_index=False).agg({
            "_revenue": "sum",
            "_qty": "sum"
        }).sort_values(by=sort_field, ascending=True)

        if grouped.empty:
            return {"product": "N/A", "revenue": 0.0, "quantity": 0}

        lowest = grouped.iloc[0]
        return {
            "product": str(lowest[prod_col]),
            "revenue": _round_currency(lowest["_revenue"]),
            "quantity": int(lowest["_qty"]) if float(lowest["_qty"]).is_integer() else _round_currency(lowest["_qty"])
        }

    # -------------------------------------------------------------
    # Product Catalog / All Items
    # -------------------------------------------------------------
    def get_all_products(self, limit: int = 50) -> List[Dict[str, Any]]:
        """Retrieve all distinct products with aggregated sales revenue and unit quantities."""
        prod_col = self.roles.get("product")
        if not prod_col or prod_col not in self.prepared_df.columns or self.prepared_df.empty:
            return []

        grouped = self.prepared_df.groupby(prod_col, as_index=False).agg({
            "_revenue": "sum",
            "_qty": "sum"
        }).sort_values(by="_revenue", ascending=False)

        results = []
        for _, row in grouped.head(limit).iterrows():
            results.append({
                "product": str(row[prod_col]),
                "revenue": _round_currency(row["_revenue"]),
                "quantity": int(row["_qty"]) if float(row["_qty"]).is_integer() else _round_currency(row["_qty"])
            })
        return results

    def compare_products(self, product1: str, product2: str) -> Dict[str, Any]:
        """Compare financial and unit performance between two products."""
        prod_col = self.roles.get("product")
        if not prod_col or prod_col not in self.prepared_df.columns or self.prepared_df.empty:
            return {}

        def get_prod_stats(p_name: str) -> Dict[str, Any]:
            mask = self.prepared_df[prod_col].astype(str).str.lower() == p_name.lower().strip()
            subset = self.prepared_df[mask]
            if subset.empty:
                # Partial match fallback
                mask = self.prepared_df[prod_col].astype(str).str.lower().str.contains(re.escape(p_name.lower().strip()))
                subset = self.prepared_df[mask]
            if subset.empty:
                return {"product": p_name, "revenue": 0.0, "quantity": 0, "found": False}
            rev = _round_currency(subset["_revenue"].sum())
            qty = subset["_qty"].sum()
            actual_name = str(subset[prod_col].iloc[0])
            return {
                "product": actual_name,
                "revenue": rev,
                "quantity": int(qty) if float(qty).is_integer() else _round_currency(qty),
                "found": True
            }

        p1_stats = get_prod_stats(product1)
        p2_stats = get_prod_stats(product2)

        rev_diff = abs(p1_stats["revenue"] - p2_stats["revenue"])
        leader = p1_stats["product"] if p1_stats["revenue"] >= p2_stats["revenue"] else p2_stats["product"]
        trailer = p2_stats["product"] if leader == p1_stats["product"] else p1_stats["product"]

        base_rev = min(p1_stats["revenue"], p2_stats["revenue"])
        pct_diff = ((rev_diff / base_rev) * 100) if base_rev > 0 else 0.0

        return {
            "product_1": p1_stats,
            "product_2": p2_stats,
            "revenue_diff": _round_currency(rev_diff),
            "leader": leader,
            "trailer": trailer,
            "percent_difference": round(pct_diff, 1)
        }

    # -------------------------------------------------------------
    # 9. Most Profitable Product
    # -------------------------------------------------------------
    def get_most_profitable_product(self) -> Dict[str, Any]:
        """Identify product with highest net profit."""
        prod_col = self.roles.get("product")
        if not prod_col or prod_col not in self.prepared_df.columns or self.prepared_df.empty:
            return {"product": "N/A", "profit": 0.0, "profit_margin": 0.0}

        grouped = self.prepared_df.groupby(prod_col, as_index=False).agg({
            "_profit": "sum",
            "_revenue": "sum"
        }).sort_values(by="_profit", ascending=False)

        if grouped.empty:
            return {"product": "N/A", "profit": 0.0, "profit_margin": 0.0}

        top = grouped.iloc[0]
        rev = float(top["_revenue"])
        prof = float(top["_profit"])
        margin = (prof / rev * 100.0) if rev > 0 else 0.0

        return {
            "product": str(top[prod_col]),
            "profit": _round_currency(prof),
            "profit_margin": _round_currency(margin)
        }

    # -------------------------------------------------------------
    # 10. Least Profitable Product
    # -------------------------------------------------------------
    def get_least_profitable_product(self) -> Dict[str, Any]:
        """Identify product with lowest or negative net profit."""
        prod_col = self.roles.get("product")
        if not prod_col or prod_col not in self.prepared_df.columns or self.prepared_df.empty:
            return {"product": "N/A", "profit": 0.0, "profit_margin": 0.0}

        grouped = self.prepared_df.groupby(prod_col, as_index=False).agg({
            "_profit": "sum",
            "_revenue": "sum"
        }).sort_values(by="_profit", ascending=True)

        if grouped.empty:
            return {"product": "N/A", "profit": 0.0, "profit_margin": 0.0}

        bottom = grouped.iloc[0]
        rev = float(bottom["_revenue"])
        prof = float(bottom["_profit"])
        margin = (prof / rev * 100.0) if rev > 0 else 0.0

        return {
            "product": str(bottom[prod_col]),
            "profit": _round_currency(prof),
            "profit_margin": _round_currency(margin)
        }

    # -------------------------------------------------------------
    # 11. Category-Wise Sales
    # -------------------------------------------------------------
    def get_category_wise_sales(self) -> List[Dict[str, Any]]:
        """Calculate aggregated revenue, quantity and profit by category."""
        cat_col = self.roles.get("category")
        if not cat_col or cat_col not in self.prepared_df.columns or self.prepared_df.empty:
            return []

        grouped = self.prepared_df.groupby(cat_col, as_index=False).agg({
            "_revenue": "sum",
            "_qty": "sum",
            "_profit": "sum"
        }).sort_values(by="_revenue", ascending=False)

        results = []
        for _, row in grouped.iterrows():
            results.append({
                "category": str(row[cat_col]),
                "revenue": _round_currency(row["_revenue"]),
                "quantity": int(row["_qty"]) if float(row["_qty"]).is_integer() else _round_currency(row["_qty"]),
                "profit": _round_currency(row["_profit"])
            })
        return results

    # -------------------------------------------------------------
    # 12. Monthly Sales
    # -------------------------------------------------------------
    def get_monthly_sales(self) -> List[Dict[str, Any]]:
        """Calculate monthly revenue and order count."""
        date_col = self.roles.get("date")
        if not date_col or date_col not in self.prepared_df.columns or self.prepared_df.empty:
            return []

        temp_df = self.prepared_df.copy()
        temp_df["_parsed_dt"] = pd.to_datetime(temp_df[date_col], errors="coerce")
        temp_df = temp_df.dropna(subset=["_parsed_dt"])
        if temp_df.empty:
            return []

        temp_df["_period"] = temp_df["_parsed_dt"].dt.to_period("M").astype(str)
        order_col = self.roles.get("order_id")

        if order_col and order_col in temp_df.columns:
            agg_rules = {"_revenue": "sum", order_col: "nunique"}
        else:
            agg_rules = {"_revenue": "sum", "_qty": "count"}

        grouped = temp_df.groupby("_period", as_index=False).agg(agg_rules)
        grouped = grouped.sort_values(by="_period")

        results = []
        for _, row in grouped.iterrows():
            order_count = int(row.iloc[2]) if len(row) > 2 else int(row["_revenue"])
            results.append({
                "period": str(row["_period"]),
                "revenue": _round_currency(row["_revenue"]),
                "orders": order_count
            })
        return results

    # -------------------------------------------------------------
    # 13. Daily Sales
    # -------------------------------------------------------------
    def get_daily_sales(self) -> List[Dict[str, Any]]:
        """Calculate daily revenue and order count."""
        date_col = self.roles.get("date")
        if not date_col or date_col not in self.prepared_df.columns or self.prepared_df.empty:
            return []

        temp_df = self.prepared_df.copy()
        temp_df["_parsed_dt"] = pd.to_datetime(temp_df[date_col], errors="coerce")
        temp_df = temp_df.dropna(subset=["_parsed_dt"])
        if temp_df.empty:
            return []

        temp_df["_date"] = temp_df["_parsed_dt"].dt.strftime("%Y-%m-%d")
        order_col = self.roles.get("order_id")

        if order_col and order_col in temp_df.columns:
            agg_rules = {"_revenue": "sum", order_col: "nunique"}
        else:
            agg_rules = {"_revenue": "sum", "_qty": "count"}

        grouped = temp_df.groupby("_date", as_index=False).agg(agg_rules)
        grouped = grouped.sort_values(by="_date")

        results = []
        for _, row in grouped.iterrows():
            order_count = int(row.iloc[2]) if len(row) > 2 else 1
            results.append({
                "date": str(row["_date"]),
                "revenue": _round_currency(row["_revenue"]),
                "orders": order_count
            })
        return results

    # -------------------------------------------------------------
    # 14. Customer-Wise Sales
    # -------------------------------------------------------------
    def get_customer_wise_sales(self, limit: Optional[int] = None) -> List[Dict[str, Any]]:
        """Calculate total spend and purchase frequency per customer."""
        cust_col = self.roles.get("customer")
        if not cust_col or cust_col not in self.prepared_df.columns or self.prepared_df.empty:
            return []

        order_col = self.roles.get("order_id")
        if order_col and order_col in self.prepared_df.columns:
            agg_rules = {"_revenue": "sum", order_col: "nunique"}
        else:
            agg_rules = {"_revenue": "sum", "_qty": "count"}

        grouped = self.prepared_df.groupby(cust_col, as_index=False).agg(agg_rules)
        grouped = grouped.sort_values(by="_revenue", ascending=False)
        if limit:
            grouped = grouped.head(limit)

        results = []
        for _, row in grouped.iterrows():
            order_count = int(row.iloc[2]) if len(row) > 2 else 1
            results.append({
                "customer": str(row[cust_col]),
                "total_spend": _round_currency(row["_revenue"]),
                "order_count": order_count
            })
        return results

    # -------------------------------------------------------------
    # 15. Sales Growth (Period-over-Period)
    # -------------------------------------------------------------
    def get_sales_growth(self, period: str = "monthly") -> List[Dict[str, Any]]:
        """Calculate percentage sales growth period-over-period."""
        if period == "daily":
            timeline = self.get_daily_sales()
            period_key = "date"
        else:
            timeline = self.get_monthly_sales()
            period_key = "period"

        if not timeline:
            return []

        growth_results = []
        for i, curr in enumerate(timeline):
            if i == 0:
                growth_results.append({
                    "period": curr[period_key],
                    "revenue": curr["revenue"],
                    "previous_revenue": 0.0,
                    "growth_percentage": 0.0
                })
            else:
                prev = timeline[i - 1]
                prev_rev = prev["revenue"]
                curr_rev = curr["revenue"]
                if prev_rev != 0.0:
                    pct = ((curr_rev - prev_rev) / abs(prev_rev)) * 100.0
                else:
                    pct = 100.0 if curr_rev > 0 else 0.0

                growth_results.append({
                    "period": curr[period_key],
                    "revenue": curr["revenue"],
                    "previous_revenue": prev_rev,
                    "growth_percentage": _round_currency(pct)
                })
        return growth_results

    # -------------------------------------------------------------
    # All KPIs Summary
    # -------------------------------------------------------------
    def get_all_kpis(self) -> Dict[str, Any]:
        """Return a consolidated dictionary of all verified metrics."""
        return {
            "total_revenue": self.get_total_revenue(),
            "total_cost": self.get_total_cost(),
            "total_profit": self.get_total_profit(),
            "profit_margin": self.get_profit_margin(),
            "average_order_value": self.get_average_order_value(),
            "total_quantity_sold": self.get_total_quantity_sold(),
            "best_selling_product": self.get_best_selling_product(),
            "lowest_selling_product": self.get_lowest_selling_product(),
            "most_profitable_product": self.get_most_profitable_product(),
            "least_profitable_product": self.get_least_profitable_product(),
            "category_wise_sales": self.get_category_wise_sales(),
            "monthly_sales": self.get_monthly_sales(),
            "daily_sales": self.get_daily_sales(),
            "customer_wise_sales": self.get_customer_wise_sales(limit=10),
            "sales_growth": self.get_sales_growth(),
        }


# =====================================================================
# Standalone Reusable Functional API (Functions 1 - 15)
# =====================================================================

def calculate_total_revenue(df: pd.DataFrame) -> float:
    return RetailCalculationEngine(df).get_total_revenue()

def calculate_total_cost(df: pd.DataFrame) -> float:
    return RetailCalculationEngine(df).get_total_cost()

def calculate_total_profit(df: pd.DataFrame) -> float:
    return RetailCalculationEngine(df).get_total_profit()

def calculate_profit_margin(df: pd.DataFrame) -> float:
    return RetailCalculationEngine(df).get_profit_margin()

def calculate_average_order_value(df: pd.DataFrame) -> float:
    return RetailCalculationEngine(df).get_average_order_value()

def calculate_total_quantity_sold(df: pd.DataFrame) -> Union[int, float]:
    return RetailCalculationEngine(df).get_total_quantity_sold()

def calculate_best_selling_product(df: pd.DataFrame, by: str = "revenue") -> Dict[str, Any]:
    return RetailCalculationEngine(df).get_best_selling_product(by=by)

def calculate_lowest_selling_product(df: pd.DataFrame, by: str = "revenue") -> Dict[str, Any]:
    return RetailCalculationEngine(df).get_lowest_selling_product(by=by)

def calculate_most_profitable_product(df: pd.DataFrame) -> Dict[str, Any]:
    return RetailCalculationEngine(df).get_most_profitable_product()

def calculate_least_profitable_product(df: pd.DataFrame) -> Dict[str, Any]:
    return RetailCalculationEngine(df).get_least_profitable_product()

def calculate_category_wise_sales(df: pd.DataFrame) -> List[Dict[str, Any]]:
    return RetailCalculationEngine(df).get_category_wise_sales()

def calculate_monthly_sales(df: pd.DataFrame) -> List[Dict[str, Any]]:
    return RetailCalculationEngine(df).get_monthly_sales()

def calculate_daily_sales(df: pd.DataFrame) -> List[Dict[str, Any]]:
    return RetailCalculationEngine(df).get_daily_sales()

def calculate_customer_wise_sales(df: pd.DataFrame, limit: Optional[int] = None) -> List[Dict[str, Any]]:
    return RetailCalculationEngine(df).get_customer_wise_sales(limit=limit)

def calculate_sales_growth(df: pd.DataFrame, period: str = "monthly") -> List[Dict[str, Any]]:
    return RetailCalculationEngine(df).get_sales_growth(period=period)
