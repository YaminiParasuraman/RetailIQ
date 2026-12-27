import pandas as pd
from backend.app.services.notification_service import NotificationService


def test_evaluate_alerts_revenue_and_anomaly():
    df = pd.DataFrame({
        "Order_Date": pd.date_range("2025-01-01", periods=10, freq="D"),
        "Total_Sales": [10.0, 10.0, 10.0, 10.0, 10.0, 10.0, 10.0, 10.0, 10.0, 1000.0],
    })
    res = NotificationService.evaluate_alerts(dataset_id=99, df=df, min_revenue_threshold=5000.0)
    assert res["count"] >= 2
    types = {n["type"] for n in res["notifications"]}
    assert "revenue_threshold" in types
    assert "sales_anomaly" in types


def test_prevent_duplicate_schedule():
    NotificationService._SCHEDULE_REGISTRY.clear()
    first = NotificationService.register_schedule(dataset_id=1, frequency="daily")
    second = NotificationService.register_schedule(dataset_id=1, frequency="daily")
    assert first["scheduled"] is True
    assert second["scheduled"] is False
    assert second["duplicate"] is True
