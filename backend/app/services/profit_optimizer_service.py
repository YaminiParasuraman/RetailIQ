import pandas as pd
import numpy as np
from typing import List, Dict
from backend.app.utils.data_cleaner import detect_column_role, standardize_dataframe

# Helper dataclasses for recommendation output (could be Pydantic models later)

class Recommendation:
    def __init__(self, entity: str, revenue: float, profit: float, margin: float | None, reason: str, action: str):
        self.entity = entity
        self.revenue = round(revenue, 2)
        self.profit = round(profit, 2)
        self.margin = round(margin, 2) if margin is not None else None
        self.reason = reason
        self.action = action

    def to_dict(self):
        return {
            "entity": self.entity,
            "revenue": self.revenue,
            "profit": self.profit,
            "margin": self.margin,
            "reason": self.reason,
            "action": self.action,
        }


class ProfitOptimizerService:
    @staticmethod
    def _extract_columns(df: pd.DataFrame) -> Dict[str, str]:
        """Detect and return column names for key roles.
        Returns a dict with keys: sales, profit, product, category, region, discount.
        Values are column names or None if not detected.
        """
        df_clean = standardize_dataframe(df)
        roles = {"sales": None, "profit": None, "product": None, "category": None, "region": None, "discount": None}
        for col in df_clean.columns:
            role = detect_column_role(str(col), str(df_clean[col].dtype))
            if role in roles and roles[role] is None:
                roles[role] = col
        return roles

    @staticmethod
    def _calc_margin(profit: float, revenue: float) -> float | None:
        if revenue and revenue != 0:
            return (profit / revenue) * 100.0
        return None

    @staticmethod
    def analyze(df: pd.DataFrame) -> Dict:
        df_clean = standardize_dataframe(df)
        cols = ProfitOptimizerService._extract_columns(df_clean)
        sales_col = cols["sales"]
        profit_col = cols["profit"]
        product_col = cols["product"]
        category_col = cols["category"]
        region_col = cols["region"]
        discount_col = cols["discount"]

        # Base checks – if essential columns missing, we cannot compute.
        if not sales_col or not profit_col:
            return {
                "error": "Required columns (sales/revenue and profit) not detected in dataset.",
                "missing_columns": [c for c in [sales_col, profit_col] if not c],
                "recommendations": [],
                "insights": {}
            }

        # Compute per‑product metrics if product column present.
        product_metrics = None
        if product_col:
            prod_grp = df_clean.groupby(product_col).agg({sales_col: "sum", profit_col: "sum"})
            prod_grp["margin"] = prod_grp.apply(lambda r: ProfitOptimizerService._calc_margin(r[profit_col], r[sales_col]), axis=1)
            product_metrics = prod_grp.reset_index()

        # Highest profit products
        top_profit = []
        if product_metrics is not None:
            top_df = product_metrics.sort_values(by=profit_col, ascending=False).head(5)
            for _, row in top_df.iterrows():
                rec = Recommendation(
                    entity=str(row[product_col]),
                    revenue=row[sales_col],
                    profit=row[profit_col],
                    margin=row["margin"],
                    reason="Highest absolute profit among products.",
                    action="Consider expanding inventory or marketing for this product."
                )
                top_profit.append(rec.to_dict())

        # Lowest profit products (could be negative profit)
        low_profit = []
        if product_metrics is not None:
            low_df = product_metrics.sort_values(by=profit_col, ascending=True).head(5)
            for _, row in low_df.iterrows():
                rec = Recommendation(
                    entity=str(row[product_col]),
                    revenue=row[sales_col],
                    profit=row[profit_col],
                    margin=row["margin"],
                    reason="Lowest (or negative) profit among products.",
                    action="Review cost structure or discontinue if unprofitable."
                )
                low_profit.append(rec.to_dict())

        # High revenue, low margin products
        high_rev_low_margin = []
        if product_metrics is not None:
            # Define high revenue as top 30% revenue and margin below overall median
            rev_threshold = product_metrics[sales_col].quantile(0.7)
            overall_margin_series = product_metrics["margin"].dropna()
            median_margin = overall_margin_series.median() if not overall_margin_series.empty else None
            filtered = product_metrics[(product_metrics[sales_col] >= rev_threshold) & (product_metrics["margin"] < median_margin)]
            for _, row in filtered.iterrows():
                rec = Recommendation(
                    entity=str(row[product_col]),
                    revenue=row[sales_col],
                    profit=row[profit_col],
                    margin=row["margin"],
                    reason="High revenue but margin below median.",
                    action="Investigate pricing or cost reduction for this product."
                )
                high_rev_low_margin.append(rec.to_dict())

        # Low‑performing categories (by profit)
        low_perf_categories = []
        if category_col:
            cat_grp = df_clean.groupby(category_col).agg({sales_col: "sum", profit_col: "sum"})
            cat_grp["margin"] = cat_grp.apply(lambda r: ProfitOptimizerService._calc_margin(r[profit_col], r[sales_col]), axis=1)
            low_cat = cat_grp.sort_values(by=profit_col, ascending=True).head(5)
            for idx, row in low_cat.iterrows():
                rec = Recommendation(
                    entity=str(idx),
                    revenue=row[sales_col],
                    profit=row[profit_col],
                    margin=row["margin"],
                    reason="Category with lowest profit.",
                    action="Consider re‑evaluating product mix or promotions for this category."
                )
                low_perf_categories.append(rec.to_dict())

        # Category profitability comparison (full list)
        category_comparison = []
        if category_col:
            for idx, row in cat_grp.iterrows():
                category_comparison.append({
                    "category": str(idx),
                    "revenue": round(row[sales_col], 2),
                    "profit": round(row[profit_col], 2),
                    "margin": round(ProfitOptimizerService._calc_margin(row[profit_col], row[sales_col]) or 0, 2),
                })

        # Regional profitability
        regional_profit = []
        if region_col:
            reg_grp = df_clean.groupby(region_col).agg({sales_col: "sum", profit_col: "sum"})
            for idx, row in reg_grp.iterrows():
                regional_profit.append({
                    "region": str(idx),
                    "revenue": round(row[sales_col], 2),
                    "profit": round(row[profit_col], 2),
                    "margin": round(ProfitOptimizerService._calc_margin(row[profit_col], row[sales_col]) or 0, 2),
                })

        # Discount patterns
        discount_analysis = []
        high_discount_products = []
        if discount_col and product_col:
            # Average discount per product
            disc_grp = df_clean.groupby(product_col).agg({discount_col: "mean", sales_col: "sum", profit_col: "sum"})
            overall_mean = disc_grp[discount_col].mean()
            overall_std = disc_grp[discount_col].std()
            for idx, row in disc_grp.iterrows():
                discount_analysis.append({
                    "product": str(idx),
                    "avg_discount": round(row[discount_col], 2),
                    "revenue": round(row[sales_col], 2),
                    "profit": round(row[profit_col], 2),
                })
                # Flag unusually high discount (mean + 2*std)
                if overall_std and row[discount_col] > overall_mean + 2 * overall_std:
                    rec = Recommendation(
                        entity=str(idx),
                        revenue=row[sales_col],
                        profit=row[profit_col],
                        margin=ProfitOptimizerService._calc_margin(row[profit_col], row[sales_col]),
                        reason="Discount rate far above average.",
                        action="Review discount policy for this product."
                    )
                    high_discount_products.append(rec.to_dict())

        # Aggregate recommendations
        recommendations = []
        recommendations.extend(top_profit)
        recommendations.extend(low_profit)
        recommendations.extend(high_rev_low_margin)
        recommendations.extend(low_perf_categories)
        recommendations.extend(high_discount_products)

        return {
            "recommendations": recommendations,
            "insights": {
                "category_comparison": category_comparison,
                "regional_profit": regional_profit,
                "discount_analysis": discount_analysis,
            },
            "missing_columns": [],
        }

