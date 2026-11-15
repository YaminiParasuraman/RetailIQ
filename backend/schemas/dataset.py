from datetime import datetime
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field

class ValidationReport(BaseModel):
    original_record_count: int = 0
    valid_record_count: int = 0
    duplicate_record_count: int = 0
    missing_value_count: int = 0
    invalid_record_count: int = 0
    cleaning_actions: List[str] = []
    notes: Optional[str] = None

class ColumnMeta(BaseModel):
    name: str
    dtype: str
    non_null_count: int
    null_count: int
    unique_count: int
    detected_role: Optional[str] = None  # date, sales, quantity, product, category, etc.

# Existing models follow


class SalesKpiSummary(BaseModel):
    total_revenue: float = 0.0
    total_units_sold: int = 0
    total_orders: int = 0
    average_order_value: float = 0.0
    total_products: int = 0
    total_categories: int = 0
    date_range_start: Optional[str] = None
    date_range_end: Optional[str] = None

class ChartDataPoint(BaseModel):
    name: str
    value: float
    secondary_value: Optional[float] = None

class SalesAnalytics(BaseModel):
    kpis: SalesKpiSummary
    revenue_trend: List[Dict[str, Any]] = []
    category_breakdown: List[Dict[str, Any]] = []
    top_products: List[Dict[str, Any]] = []
    payment_or_region_breakdown: List[Dict[str, Any]] = []

class DatasetResponse(BaseModel):
    id: int
    filename: str
    file_size_bytes: int
    row_count: int
    column_count: int
    columns: List[ColumnMeta]
    summary_metrics: Optional[SalesAnalytics] = None
    validation_report: Optional[ValidationReport] = None
    created_at: datetime

    class Config:
        from_attributes = True
    id: int
    filename: str
    file_size_bytes: int
    row_count: int
    column_count: int
    columns: List[ColumnMeta]
    summary_metrics: Optional[SalesAnalytics] = None
    created_at: datetime

    class Config:
        from_attributes = True

class DatasetListItem(BaseModel):
    id: int
    filename: str
    file_size_bytes: int
    row_count: int
    column_count: int
    created_at: datetime

    class Config:
        from_attributes = True

