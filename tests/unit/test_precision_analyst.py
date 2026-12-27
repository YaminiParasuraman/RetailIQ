from pathlib import Path
from backend.app.utils.file_handler import load_dataframe_from_path
from backend.app.services.calculation_engine import RetailCalculationEngine


def test_precision_analyst_against_sample_csv():
    sample_path = Path(__file__).resolve().parents[2] / "data" / "samples" / "retailiq_sample_data.csv"
    df = load_dataframe_from_path(sample_path)
    engine = RetailCalculationEngine(df)

    total_rev = engine.get_total_revenue()
    assert total_rev > 0

    aov = engine.get_average_order_value()
    assert aov > 0

    qty = engine.get_total_quantity_sold()
    assert qty > 0

    cat_sales = engine.get_category_wise_sales()
    assert len(cat_sales) > 0

    monthly = engine.get_monthly_sales()
    assert len(monthly) > 0
