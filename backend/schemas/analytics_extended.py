from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

class KpiSummary(BaseModel):
    total_revenue: Optional[float] = None
    total_profit: Optional[float] = None
    total_orders: Optional[int] = None
    total_quantity_sold: Optional[int] = None
    average_order_value: Optional[float] = None
    average_profit_margin: Optional[float] = None
    total_customers: Optional[int] = None
    average_discount: Optional[float] = None
    unavailable_metrics: List[str] = Field(default_factory=list)

class TimeSeriesPoint(BaseModel):
    period: str
    value: float

class ProductStat(BaseModel):
    product: str
    revenue: float
    quantity: int
    profit: Optional[float] = None

class CategoryStat(BaseModel):
    category: str
    revenue: float
    profit: Optional[float] = None
    contribution_percent: Optional[float] = None

class CustomerStat(BaseModel):
    customer_id: Any
    total_spent: float
    order_count: int
    is_repeat: bool

class RegionStat(BaseModel):
    region: str
    revenue: float
    profit: Optional[float] = None

class DiscountStat(BaseModel):
    discount_rate: float
    count: int
    average_profit: Optional[float] = None

class FullAnalyticsResponse(BaseModel):
    kpis: KpiSummary
    daily_sales: List[TimeSeriesPoint] = []
    weekly_sales: List[TimeSeriesPoint] = []
    monthly_sales: List[TimeSeriesPoint] = []
    yearly_sales: List[TimeSeriesPoint] = []
    top_products_by_revenue: List[ProductStat] = []
    top_products_by_quantity: List[ProductStat] = []
    lowest_performing_products: List[ProductStat] = []
    product_profitability: List[ProductStat] = []
    category_stats: List[CategoryStat] = []
    customer_stats: List[CustomerStat] = []
    region_stats: List[RegionStat] = []
    discount_stats: List[DiscountStat] = []
    revenue_growth: List[TimeSeriesPoint] = []
    sales_comparisons: Dict[str, Any] = {}

