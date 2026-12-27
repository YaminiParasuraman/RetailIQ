from typing import Optional
from pathlib import Path
import pandas as pd

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from backend.app.database.connection import get_db
from backend.app.models.dataset import DatasetModel
from backend.app.services.analytics_service import AnalyticsService
from backend.app.services.profit_optimizer_service import ProfitOptimizerService
from backend.app.schemas.analytics import AnalyticsResponse
from backend.app.utils.file_handler import load_dataframe_from_path
from backend.app.utils.data_cleaner import detect_column_role

router = APIRouter(prefix="/analytics", tags=["analytics"])


def get_dataset_or_404(dataset_id: int, db: Session):
    dataset = db.query(DatasetModel).filter(DatasetModel.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    return dataset


def apply_analytics_filters(
    df: pd.DataFrame,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    category: Optional[str] = None,
    region: Optional[str] = None,
) -> pd.DataFrame:
    """Apply optional date, category, and region filters without mutating the source DataFrame."""
    filtered = df.copy()
    date_col = next((c for c in filtered.columns if detect_column_role(str(c), str(filtered[c].dtype)) == "date"), None)
    cat_col = next((c for c in filtered.columns if detect_column_role(str(c), str(filtered[c].dtype)) == "category"), None)
    reg_col = next((c for c in filtered.columns if detect_column_role(str(c), str(filtered[c].dtype)) == "region"), None)

    if date_col and (start_date or end_date):
        parsed_dates = pd.to_datetime(filtered[date_col], errors="coerce")
        if start_date:
            filtered = filtered[parsed_dates >= pd.to_datetime(start_date)]
            parsed_dates = parsed_dates.loc[filtered.index]
        if end_date:
            filtered = filtered[parsed_dates <= pd.to_datetime(end_date)]

    if cat_col and category:
        filtered = filtered[filtered[cat_col].astype(str).str.lower() == category.strip().lower()]

    if reg_col and region:
        filtered = filtered[filtered[reg_col].astype(str).str.lower() == region.strip().lower()]

    return filtered


@router.get("/summary/{dataset_id}", response_model=AnalyticsResponse)
def analytics_summary(
    dataset_id: int,
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    region: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Return full analytics summary for a dataset with optional filters."""
    dataset = get_dataset_or_404(dataset_id, db)
    df = load_dataframe_from_path(Path(dataset.file_path))
    df = apply_analytics_filters(df, start_date=start_date, end_date=end_date, category=category, region=region)
    return AnalyticsService.compute_sales_analytics(df)


@router.get("/profit-optimizer/{dataset_id}")
def analytics_profit_optimizer(dataset_id: int, db: Session = Depends(get_db)):
    """Return data-driven profit optimization recommendations for a dataset."""
    dataset = get_dataset_or_404(dataset_id, db)
    df = load_dataframe_from_path(Path(dataset.file_path))
    return ProfitOptimizerService.analyze(df)


@router.get("/insights/{dataset_id}")
def analytics_insights(dataset_id: int, db: Session = Depends(get_db)):
    """Generate deterministic business insights for a dataset."""
    from backend.app.services.insights_service import InsightsService
    dataset = get_dataset_or_404(dataset_id, db)
    df = load_dataframe_from_path(Path(dataset.file_path))
    return InsightsService.generate_insights(dataset_id, df)


@router.get("/forecast/{dataset_id}")
def analytics_forecast(
    dataset_id: int,
    granularity: str = Query("daily"),
    horizon: int = Query(30, ge=1, le=365),
    db: Session = Depends(get_db),
):
    """Generate chronological sales forecast with confidence intervals."""
    from backend.app.services.forecasting_service import ForecastingService
    dataset = get_dataset_or_404(dataset_id, db)
    df = load_dataframe_from_path(Path(dataset.file_path))
    return ForecastingService.generate_forecast(df, granularity=granularity, horizon=horizon)


@router.get("/ml/{dataset_id}")
def analytics_ml(dataset_id: int, db: Session = Depends(get_db)):
    """Run customer segmentation, anomaly detection, and market basket analysis."""
    from backend.app.services.ml.segmentation_service import CustomerSegmentationService
    from backend.app.services.ml.anomaly_service import AnomalyDetectionService
    from backend.app.services.ml.basket_service import MarketBasketService

    dataset = get_dataset_or_404(dataset_id, db)
    df = load_dataframe_from_path(Path(dataset.file_path))
    return {
        "segmentation": CustomerSegmentationService.segment(df),
        "anomalies": AnomalyDetectionService.detect(df),
        "market_basket": MarketBasketService.analyze(df),
    }


@router.get("/decision-simulator/{dataset_id}")
def analytics_decision_simulator(
    dataset_id: int,
    price_change_pct: float = Query(0.0, ge=-50.0, le=100.0),
    discount_change_pct: float = Query(0.0, ge=-50.0, le=50.0),
    db: Session = Depends(get_db),
):
    """Simulate price and discount scenarios against actual baseline metrics."""
    from backend.app.services.decision_service import DecisionService
    dataset = get_dataset_or_404(dataset_id, db)
    df = load_dataframe_from_path(Path(dataset.file_path))
    return DecisionService.simulate_scenario(df, price_change_pct=price_change_pct, discount_change_pct=discount_change_pct)


@router.get("/inventory/{dataset_id}")
def analytics_inventory(dataset_id: int, db: Session = Depends(get_db)):
    """Analyze stock levels and reorder risks when inventory columns exist."""
    from backend.app.services.decision_service import DecisionService
    dataset = get_dataset_or_404(dataset_id, db)
    df = load_dataframe_from_path(Path(dataset.file_path))
    return DecisionService.analyze_inventory(df)


# Alias routes for specific aspects – they all return the same structure, frontend can pick needed parts
@router.get("/sales/{dataset_id}", response_model=AnalyticsResponse)
def analytics_sales(
    dataset_id: int,
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    region: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    return analytics_summary(dataset_id, start_date, end_date, category, region, db)


@router.get("/products/{dataset_id}", response_model=AnalyticsResponse)
def analytics_products(
    dataset_id: int,
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    region: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    return analytics_summary(dataset_id, start_date, end_date, category, region, db)


@router.get("/customers/{dataset_id}", response_model=AnalyticsResponse)
def analytics_customers(
    dataset_id: int,
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    region: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    return analytics_summary(dataset_id, start_date, end_date, category, region, db)


@router.get("/regions/{dataset_id}", response_model=AnalyticsResponse)
def analytics_regions(
    dataset_id: int,
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    region: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    return analytics_summary(dataset_id, start_date, end_date, category, region, db)

