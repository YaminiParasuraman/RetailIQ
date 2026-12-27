from datetime import datetime, timezone
from typing import Any, Dict, List
import pandas as pd

from backend.app.services.analytics_service import AnalyticsService
from backend.app.services.profit_optimizer_service import ProfitOptimizerService


class InsightsService:
    """Deterministic business insights generator backed by verified analytics."""

    @staticmethod
    def generate_insights(dataset_id: int, df: pd.DataFrame) -> Dict[str, Any]:
        analytics = AnalyticsService.compute_sales_analytics(df)
        optimizer = ProfitOptimizerService.analyze(df)
        kpis = analytics.kpis

        insights: List[Dict[str, Any]] = []
        seen_titles = set()

        def add_insight(category: str, severity: str, title: str, summary: str, metrics: List[str], action: str):
            if title in seen_titles:
                return
            seen_titles.add(title)
            insights.append({
                "category": category,
                "severity": severity,
                "title": title,
                "summary": summary,
                "supporting_metrics": metrics,
                "recommended_action": action,
            })

        # 1. Revenue & AOV insight
        add_insight(
            category="Revenue",
            severity="info",
            title="Revenue & Order Baseline",
            summary=f"Total revenue is {kpis.total_revenue:,.2f} across {kpis.total_orders:,} orders (AOV: {kpis.average_order_value:,.2f}).",
            metrics=[
                f"Total Revenue: {kpis.total_revenue:,.2f}",
                f"Total Orders: {kpis.total_orders:,}",
                f"Average Order Value: {kpis.average_order_value:,.2f}",
            ],
            action="Track weekly AOV and bundle top-selling SKUs to lift order size.",
        )

        # 2. Top product performance
        if analytics.top_products:
            top = analytics.top_products[0]
            add_insight(
                category="Product",
                severity="success",
                title=f"Top Performer: {top.get('product', 'N/A')}",
                summary=f"{top.get('product')} leads revenue at {top.get('revenue', 0):,.2f} ({top.get('units', 0):,} units).",
                metrics=[
                    f"Product Revenue: {top.get('revenue', 0):,.2f}",
                    f"Units Sold: {top.get('units', 0):,}",
                ],
                action="Ensure safety stock is maintained and feature this SKU in primary campaigns.",
            )

        # 3. Profitability warnings from ProfitOptimizerService
        for rec in optimizer.get("recommendations", [])[:3]:
            add_insight(
                category="Profitability",
                severity="warning",
                title=f"Margin Opportunity: {rec.get('entity', 'Product')}",
                summary=rec.get("reason", "Margin below target threshold."),
                metrics=[
                    f"Revenue: {rec.get('revenue', 0):,.2f}",
                    f"Profit: {rec.get('profit', 0):,.2f}",
                ],
                action=rec.get("action", "Review pricing or discount depth."),
            )

        # 4. Category concentration
        if analytics.category_breakdown:
            top_cat = analytics.category_breakdown[0]
            share = (top_cat.get("revenue", 0) / kpis.total_revenue * 100) if kpis.total_revenue else 0
            add_insight(
                category="Category",
                severity="info",
                title=f"Leading Category: {top_cat.get('category', 'N/A')}",
                summary=f"{top_cat.get('category')} accounts for {share:.1f}% of total revenue.",
                metrics=[f"Category Revenue: {top_cat.get('revenue', 0):,.2f}", f"Share: {share:.1f}%"],
                action="Expand high-margin sub-items within this category while diversifying secondary lines.",
            )

        return {
            "dataset_id": dataset_id,
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "insight_count": len(insights),
            "insights": insights,
        }
