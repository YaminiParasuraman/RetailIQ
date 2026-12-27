from typing import Any, Dict, Optional
import numpy as np
import pandas as pd

from backend.app.services.calculation_engine import RetailCalculationEngine
from backend.app.utils.data_cleaner import detect_column_role, standardize_dataframe


class DecisionService:
    """Decision-support scenario simulator and inventory planner."""

    @staticmethod
    def simulate_scenario(
        df: pd.DataFrame,
        price_change_pct: float = 0.0,
        discount_change_pct: float = 0.0,
    ) -> Dict[str, Any]:
        engine = RetailCalculationEngine(df)
        actual_revenue = engine.get_total_revenue()
        actual_profit = engine.get_total_profit()

        df_clean = standardize_dataframe(df)
        price_col = next((c for c in df_clean.columns if detect_column_role(str(c), str(df_clean[c].dtype)) == "unit_price"), None)
        qty_col = next((c for c in df_clean.columns if detect_column_role(str(c), str(df_clean[c].dtype)) == "quantity"), None)

        elasticity: Optional[float] = None
        assumptions = [
            "Baseline figures are computed directly from actual dataset records.",
            f"Proposed scenario applies {price_change_pct:+.1f}% price change and {discount_change_pct:+.1f}% discount adjustment.",
        ]

        if price_col and qty_col:
            valid = df_clean[[price_col, qty_col]].apply(pd.to_numeric, errors="coerce").dropna()
            valid = valid[(valid[price_col] > 0) & (valid[qty_col] > 0)]
            if len(valid) >= 10:
                log_p = np.log(valid[price_col].to_numpy(dtype=float))
                log_q = np.log(valid[qty_col].to_numpy(dtype=float))
                if np.std(log_p) > 0:
                    elasticity = float(np.polyfit(log_p, log_q, 1)[0])
                    assumptions.append(f"Empirical price elasticity estimated from {len(valid)} historical observations: {elasticity:.2f}.")

        if elasticity is None:
            volume_multiplier = 1.0
            assumptions.append("Insufficient historical price/quantity variance to estimate elasticity; assuming constant unit volume (0% volume shift).")
        else:
            effective_price_pct = (price_change_pct - discount_change_pct) / 100.0
            volume_multiplier = max(0.1, 1.0 + elasticity * effective_price_pct)

        net_price_multiplier = max(0.1, 1.0 + (price_change_pct - discount_change_pct) / 100.0)
        estimated_revenue = actual_revenue * net_price_multiplier * volume_multiplier
        estimated_profit = (
            actual_profit + (estimated_revenue - actual_revenue)
            if actual_profit is not None
            else None
        )

        return {
            "actual": {
                "revenue": round(actual_revenue, 2),
                "profit": round(actual_profit, 2) if actual_profit is not None else None,
            },
            "estimated": {
                "revenue": round(estimated_revenue, 2),
                "profit": round(estimated_profit, 2) if estimated_profit is not None else None,
            },
            "elasticity_used": round(elasticity, 3) if elasticity is not None else None,
            "assumptions": assumptions,
        }

    @staticmethod
    def analyze_inventory(df: pd.DataFrame) -> Dict[str, Any]:
        df_clean = standardize_dataframe(df)
        stock_col = next(
            (c for c in df_clean.columns if any(k in str(c).lower() for k in ["stock", "inventory", "on_hand"])),
            None,
        )
        prod_col = next((c for c in df_clean.columns if detect_column_role(str(c), str(df_clean[c].dtype)) == "product"), None)

        if not stock_col or not prod_col:
            return {
                "inventory_available": False,
                "message": "No stock/inventory quantity column found in this dataset. Inventory quantities are never fabricated.",
                "low_stock_items": [],
                "slow_moving_items": [],
            }

        work = df_clean[[prod_col, stock_col]].copy()
        work[stock_col] = pd.to_numeric(work[stock_col], errors="coerce").fillna(0.0)
        grouped = work.groupby(prod_col)[stock_col].min().reset_index()
        low_stock = grouped[grouped[stock_col] <= 10].sort_values(stock_col).head(10)

        return {
            "inventory_available": True,
            "stock_column": stock_col,
            "low_stock_items": [
                {"product": str(r[prod_col]), "stock_level": float(r[stock_col]), "action": "Reorder recommended"}
                for _, r in low_stock.iterrows()
            ],
            "slow_moving_items": [],
        }
