from pydantic import BaseModel
from typing import List, Optional

class KpiSummary(BaseModel):
    total_revenue: float
    total_units_sold: int
    total_orders: int
    average_order_value: float
    total_products: int
    total_categories: int
    date_range_start: Optional[str] = None
    date_range_end: Optional[str] = None

class PeriodRevenue(BaseModel):
    period: str
    sales: float

class CategoryRevenue(BaseModel):
    category: str
    revenue: float

class ProductInfo(BaseModel):
    product: str
    revenue: float
    units: int

class RegionInfo(BaseModel):
    name: str
    value: float

class AnalyticsResponse(BaseModel):
    kpis: KpiSummary
    revenue_trend: List[PeriodRevenue]
    category_breakdown: List[CategoryRevenue]
    top_products: List[ProductInfo]
    payment_or_region_breakdown: List[RegionInfo]

