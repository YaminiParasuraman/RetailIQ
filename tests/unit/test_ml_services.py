import pandas as pd
from backend.app.services.ml.segmentation_service import CustomerSegmentationService
from backend.app.services.ml.anomaly_service import AnomalyDetectionService
from backend.app.services.ml.basket_service import MarketBasketService


def test_customer_segmentation():
    df = pd.DataFrame({
        "Customer_ID": ["C1", "C2", "C3", "C4", "C5", "C1"],
        "Order_Date": ["2025-01-01", "2025-01-02", "2025-01-05", "2025-01-10", "2025-01-15", "2025-01-20"],
        "Order_ID": ["O1", "O2", "O3", "O4", "O5", "O6"],
        "Total_Sales": [500, 100, 50, 300, 20, 600],
    })
    res = CustomerSegmentationService.segment(df)
    assert res["sufficient_data"] is True
    assert res["total_customers"] == 5
    assert len(res["segments"]) > 0


def test_anomaly_detection():
    df = pd.DataFrame({
        "Order_Date": pd.date_range("2025-01-01", periods=10, freq="D"),
        "Total_Sales": [100, 105, 98, 102, 101, 99, 103, 97, 100, 5000],
    })
    res = AnomalyDetectionService.detect(df, z_threshold=2.0)
    assert res["sufficient_data"] is True
    assert len(res["anomalies"]) >= 1


def test_market_basket_analysis():
    df = pd.DataFrame({
        "Order_ID": ["O1", "O1", "O2", "O2", "O3", "O3"],
        "Product": ["Bread", "Milk", "Bread", "Milk", "Bread", "Eggs"],
    })
    res = MarketBasketService.analyze(df, min_support=0.1)
    assert res["sufficient_data"] is True
    assert len(res["rules"]) >= 1
    assert len(res["recommendations"]) >= 1
