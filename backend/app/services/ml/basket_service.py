from itertools import combinations
from typing import Any, Dict, List
import pandas as pd

from backend.app.utils.data_cleaner import detect_column_role, standardize_dataframe


class MarketBasketService:
    """Transaction-level association rules (support, confidence, lift) & product recommendations."""

    @staticmethod
    def analyze(df: pd.DataFrame, min_support: float = 0.02) -> Dict[str, Any]:
        df_clean = standardize_dataframe(df)
        order_col = next((c for c in df_clean.columns if detect_column_role(str(c), str(df_clean[c].dtype)) == "order_id"), None)
        prod_col = next((c for c in df_clean.columns if detect_column_role(str(c), str(df_clean[c].dtype)) == "product"), None)

        if not order_col or not prod_col:
            return {
                "sufficient_data": False,
                "warning": "Order ID and Product columns are required for market basket analysis.",
                "rules": [],
                "recommendations": [],
            }

        baskets = (
            df_clean.dropna(subset=[order_col, prod_col])
            .groupby(order_col)[prod_col]
            .apply(lambda s: sorted(set(s.astype(str).str.strip())))
        )
        total_txns = len(baskets)
        if total_txns < 3:
            return {
                "sufficient_data": False,
                "warning": "At least 3 transactions are required for association rules.",
                "rules": [],
                "recommendations": [],
            }

        item_counts: Dict[str, int] = {}
        pair_counts: Dict[tuple, int] = {}
        for items in baskets:
            for item in items:
                item_counts[item] = item_counts.get(item, 0) + 1
            for a, b in combinations(items, 2):
                pair_counts[(a, b)] = pair_counts.get((a, b), 0) + 1

        rules: List[Dict[str, Any]] = []
        for (a, b), cnt in pair_counts.items():
            support = cnt / total_txns
            if support < min_support:
                continue
            conf_ab = cnt / item_counts[a]
            lift = conf_ab / (item_counts[b] / total_txns)
            rules.append({
                "antecedent": a,
                "consequent": b,
                "support": round(support, 4),
                "confidence": round(conf_ab, 4),
                "lift": round(lift, 2),
            })

        rules.sort(key=lambda r: (r["lift"], r["confidence"]), reverse=True)
        top_rules = rules[:15]
        recommendations = [
            {
                "if_bought": r["antecedent"],
                "recommend": r["consequent"],
                "reason": f"Bought together in {r['support']*100:.1f}% of orders (confidence {r['confidence']*100:.1f}%, lift {r['lift']}x).",
            }
            for r in top_rules[:5]
        ]

        return {
            "sufficient_data": True,
            "total_transactions": total_txns,
            "rules": top_rules,
            "recommendations": recommendations,
        }
