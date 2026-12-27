from datetime import datetime, timezone
from typing import Any, Dict, List
import pandas as pd

from backend.app.services.calculation_engine import RetailCalculationEngine
from backend.app.services.ml.anomaly_service import AnomalyDetectionService
from backend.app.services.decision_service import DecisionService


class NotificationService:
    """In-app business alerts, notification history, and scheduled report dispatch."""

    _SCHEDULE_REGISTRY: Dict[str, str] = {}

    @staticmethod
    def evaluate_alerts(
        dataset_id: int,
        df: pd.DataFrame,
        min_revenue_threshold: float = 0.0,
    ) -> Dict[str, Any]:
        now_utc = datetime.now(timezone.utc).isoformat()
        notifications: List[Dict[str, Any]] = []

        engine = RetailCalculationEngine(df)
        total_rev = engine.get_total_revenue()
        if min_revenue_threshold > 0 and total_rev < min_revenue_threshold:
            notifications.append({
                "id": f"rev-{dataset_id}",
                "type": "revenue_threshold",
                "severity": "warning",
                "title": "Revenue Below Threshold",
                "message": f"Total revenue ({total_rev:,.2f}) is below configured threshold ({min_revenue_threshold:,.2f}).",
                "created_at": now_utc,
                "delivery_status": "delivered",
            })

        anomalies = AnomalyDetectionService.detect(df)
        if anomalies.get("sufficient_data") and anomalies.get("anomalies"):
            top_anom = anomalies["anomalies"][0]
            notifications.append({
                "id": f"anom-{dataset_id}-{top_anom['period_or_row']}",
                "type": "sales_anomaly",
                "severity": "warning",
                "title": f"Sales Anomaly Detected ({top_anom['direction']})",
                "message": top_anom["explanation"],
                "created_at": now_utc,
                "delivery_status": "delivered",
            })

        inv = DecisionService.analyze_inventory(df)
        if inv.get("inventory_available") and inv.get("low_stock_items"):
            notifications.append({
                "id": f"inv-{dataset_id}",
                "type": "inventory_alert",
                "severity": "warning",
                "title": "Low Stock Alert",
                "message": f"{len(inv['low_stock_items'])} product(s) are at or below reorder threshold.",
                "created_at": now_utc,
                "delivery_status": "delivered",
            })

        return {
            "dataset_id": dataset_id,
            "evaluated_at": now_utc,
            "count": len(notifications),
            "notifications": notifications,
        }

    @classmethod
    def register_schedule(cls, dataset_id: int, frequency: str) -> Dict[str, Any]:
        key = f"{dataset_id}:{frequency.lower()}"
        now_utc = datetime.now(timezone.utc).isoformat()
        if key in cls._SCHEDULE_REGISTRY:
            return {
                "scheduled": False,
                "duplicate": True,
                "message": f"A {frequency} report schedule already exists for dataset {dataset_id}.",
                "registered_at": cls._SCHEDULE_REGISTRY[key],
            }
        cls._SCHEDULE_REGISTRY[key] = now_utc
        return {
            "scheduled": True,
            "duplicate": False,
            "dataset_id": dataset_id,
            "frequency": frequency.lower(),
            "registered_at": now_utc,
            "timezone": "UTC",
        }
