import pandas as pd
from backend.app.api.endpoints.analytics import apply_analytics_filters
from backend.app.services.profit_optimizer_service import ProfitOptimizerService


def test_apply_analytics_filters():
    df = pd.DataFrame({
        "Order_Date": ["2025-01-10", "2025-02-15", "2025-03-20"],
        "Category": ["Electronics", "Grocery", "Electronics"],
        "Region": ["North", "South", "North"],
        "Total_Sales": [100.0, 50.0, 200.0],
    })

    by_cat = apply_analytics_filters(df, category="electronics")
    assert len(by_cat) == 2

    by_date = apply_analytics_filters(df, start_date="2025-02-01", end_date="2025-02-28")
    assert len(by_date) == 1
    assert by_date.iloc[0]["Category"] == "Grocery"


def test_profit_optimizer_missing_optional_columns():
    df = pd.DataFrame({
        "Product": ["A", "B"],
        "Total_Sales": [100.0, 200.0],
    })
    result = ProfitOptimizerService.analyze(df)
    assert isinstance(result, dict)
