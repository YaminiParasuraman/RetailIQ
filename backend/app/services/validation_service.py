import json
from typing import List
import pandas as pd
from backend.app.schemas.dataset import ValidationReport

def generate_validation_report(df: pd.DataFrame) -> ValidationReport:
    """Generate a ValidationReport for the given DataFrame.
    This function does NOT modify the original DataFrame.
    It computes:
    - original_record_count: total rows
    - valid_record_count: rows that pass all checks (no missing values, no duplicate rows, no invalid dates, no invalid numeric values)
    - duplicate_record_count: number of duplicate rows (based on all columns)
    - missing_value_count: total missing value cells across the dataset
    - invalid_record_count: rows flagged as invalid (either date conversion failure or numeric conversion failure)
    - cleaning_actions: descriptive list of findings/actions
    The logic aims to be simple yet extensible.
    """
    total_rows = len(df)
    # Missing values
    missing_cells = df.isna().sum().sum()
    # Duplicate rows
    duplicate_rows = df.duplicated().sum()
    # Invalid dates detection: attempt to parse columns inferred as dates.
    date_invalid_rows = set()
    cleaning_actions: List[str] = []
    # Identify date columns by dtype or name patterns (reuse ROLE_PATTERNS from data_cleaner if needed)
    # Simple heuristic: columns with datetime dtype or name containing 'date'/'time'
    date_cols = [c for c in df.columns if pd.api.types.is_datetime64_any_dtype(df[c]) or "date" in str(c).lower() or "time" in str(c).lower()]
    for col in date_cols:
        # coerce errors to NaT and count how many become NaT that were not originally NaN
        coerced = pd.to_datetime(df[col], errors='coerce')
        invalid = coerced.isna() & ~df[col].isna()
        count_invalid = invalid.sum()
        if count_invalid:
            cleaning_actions.append(f"Found {count_invalid} invalid date values in column `{col}`")
            date_invalid_rows.update(df[invalid].index.tolist())
    # Invalid numeric detection for columns that look numeric (dtype object but contain numbers)
    numeric_invalid_rows = set()
    numeric_cols = []
    for col in df.columns:
        if pd.api.types.is_numeric_dtype(df[col]):
            numeric_cols.append(col)
        else:
            # try to cast to numeric after stripping common currency symbols
            sample = df[col].dropna().astype(str).str.replace(r"[,$€£₹¥]", "", regex=True)
            if sample.str.contains(r"^-?[0-9]+(?:\.[0-9]+)?$").any():
                numeric_cols.append(col)
    for col in numeric_cols:
        # Attempt conversion
        coerced = pd.to_numeric(
            df[col].astype(str).str.replace(r"[,$€£₹¥]", "", regex=True) if df[col].dtype == object else df[col],
            errors='coerce'
        )
        invalid = coerced.isna() & ~df[col].isna()
        count_invalid = invalid.sum()
        if count_invalid:
            cleaning_actions.append(f"Found {count_invalid} invalid numeric values in column `{col}`")
            numeric_invalid_rows.update(df[invalid].index.tolist())

        # Check negative values (support legitimate refunds/returns)
        valid_nums = coerced.dropna()
        negatives = valid_nums[valid_nums < 0]
        if len(negatives) > 0:
            cleaning_actions.append(f"Detected {len(negatives)} negative values in column `{col}` (legitimate refunds/returns supported)")
    # Combine invalid rows from date and numeric checks
    invalid_rows = date_invalid_rows.union(numeric_invalid_rows)
    invalid_count = len(invalid_rows)
    # Determine valid records (exclude duplicates and invalid rows)
    # Note: duplicates are counted separately; a row can be both duplicate and invalid.
    valid_records = total_rows - duplicate_rows - invalid_count
    # Ensure not negative
    if valid_records < 0:
        valid_records = 0
    # Build report
    report = ValidationReport(
        original_record_count=total_rows,
        valid_record_count=valid_records,
        duplicate_record_count=duplicate_rows,
        missing_value_count=int(missing_cells),
        invalid_record_count=invalid_count,
        cleaning_actions=cleaning_actions,
    )
    return report

