import pandas as pd
from backend.app.services.insights_service import InsightsService


def test_generate_insights_deterministic():
    df = pd.DataFrame({
        "Product": ["Laptop", "Mouse", "Laptop"],
        "Category": ["Electronics", "Accessories", "Electronics"],
        "Total_Sales": [1200.0, 50.0, 1200.0],
        "Quantity": [1, 2, 1],
        "Order_ID": ["ORD-1", "ORD-2", "ORD-3"],
    })
    res = InsightsService.generate_insights(dataset_id=1, df=df)
    assert res["dataset_id"] == 1
    assert res["insight_count"] >= 2
    titles = [i["title"] for i in res["insights"]]
    assert len(titles) == len(set(titles))
