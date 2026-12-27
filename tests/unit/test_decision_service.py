import pandas as pd
from backend.app.services.decision_service import DecisionService


def test_simulate_scenario_without_elasticity():
    df = pd.DataFrame({
        "Product": ["A", "B"],
        "Total_Sales": [100.0, 200.0],
        "Profit": [20.0, 40.0],
    })
    res = DecisionService.simulate_scenario(df, price_change_pct=10.0, discount_change_pct=0.0)
    assert res["actual"]["revenue"] == 300.0
    assert res["estimated"]["revenue"] == 330.0
    assert res["elasticity_used"] is None


def test_inventory_missing_stock_column():
    df = pd.DataFrame({"Product": ["A"], "Total_Sales": [100.0]})
    res = DecisionService.analyze_inventory(df)
    assert res["inventory_available"] is False
