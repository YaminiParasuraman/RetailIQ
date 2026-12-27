from pathlib import Path
import pandas as pd
from backend.app.utils.data_cleaner import detect_column_role, standardize_dataframe
from backend.app.utils.file_handler import load_dataframe_from_path
from backend.app.services.validation_service import generate_validation_report


def test_column_naming_conventions():
    assert detect_column_role("Order_ID", "object") == "order_id"
    assert detect_column_role("txn_id", "object") == "order_id"
    assert detect_column_role("Order Date", "object") == "date"
    assert detect_column_role("Total_Sales", "float64") == "sales"
    assert detect_column_role("qty", "int64") == "quantity"
    assert detect_column_role("Product Name", "object") == "product"
    assert detect_column_role("net_profit", "float64") == "profit"


def test_validation_duplicates_missing_and_malformed_dates():
    df = pd.DataFrame({
        "Order_Date": ["2025-01-01", "not-a-date", "2025-01-01"],
        "Product": ["Widget A", None, "Widget A"],
        "Total_Sales": ["$100.00", "200.00", "$100.00"],
    })
    report = generate_validation_report(df)
    assert report.original_record_count == 3
    assert report.duplicate_record_count == 1
    assert report.missing_value_count >= 1
    assert any("invalid date" in a.lower() for a in report.cleaning_actions)

    # Original DataFrame must remain unmodified
    assert df.loc[1, "Order_Date"] == "not-a-date"


def test_sample_csv_and_excel_datasets():
    samples_dir = Path(__file__).resolve().parents[2] / "data" / "samples"
    csv_file = samples_dir / "retailiq_sample_data.csv"
    xlsx_file = samples_dir / "sample_retail_grocery_dataset_inr.xlsx"

    if csv_file.exists():
        df_csv = load_dataframe_from_path(csv_file)
        assert not df_csv.empty
        rep_csv = generate_validation_report(df_csv)
        assert rep_csv.original_record_count == len(df_csv)

    if xlsx_file.exists():
        df_xlsx = load_dataframe_from_path(xlsx_file)
        assert not df_xlsx.empty
        rep_xlsx = generate_validation_report(df_xlsx)
        assert rep_xlsx.original_record_count == len(df_xlsx)
