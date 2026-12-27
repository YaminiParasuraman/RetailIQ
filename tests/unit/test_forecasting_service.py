import pandas as pd
from backend.app.services.forecasting_service import ForecastingService


def test_forecasting_sufficient_data():
    dates = pd.date_range("2025-01-01", periods=20, freq="D")
    df = pd.DataFrame({
        "Order_Date": dates,
        "Total_Sales": [100 + i * 5 for i in range(20)],
    })
    res = ForecastingService.generate_forecast(df, granularity="daily", horizon=7)
    assert res["sufficient_data"] is True
    assert len(res["forecast"]) == 7
    assert res["evaluation"] is not None
    assert "not guaranteed" in res["disclaimer"].lower()


def test_forecasting_insufficient_data():
    df = pd.DataFrame({
        "Order_Date": ["2025-01-01", "2025-01-02"],
        "Total_Sales": [100.0, 120.0],
    })
    res = ForecastingService.generate_forecast(df, granularity="daily", horizon=7)
    assert res["sufficient_data"] is False
    assert len(res["warnings"]) > 0
