import json
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.app.database.connection import get_db
from backend.app.models.dataset import DatasetModel
from backend.app.services.analytics_service import AnalyticsService
from backend.app.schemas.analytics import AnalyticsResponse

router = APIRouter(prefix="/analytics", tags=["analytics"])

def get_dataset_or_404(dataset_id: int, db: Session):
    dataset = db.query(DatasetModel).filter(DatasetModel.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    return dataset

@router.get("/summary/{dataset_id}", response_model=AnalyticsResponse)
def analytics_summary(dataset_id: int, db: Session = Depends(get_db)):
    """Return full analytics summary for a dataset."""
    dataset = get_dataset_or_404(dataset_id, db)
    # Load dataframe
    from backend.app.utils.file_handler import load_dataframe_from_path
    from pathlib import Path
    df = load_dataframe_from_path(Path(dataset.file_path))
    analytics = AnalyticsService.compute_sales_analytics(df)
    return analytics

# Alias routes for specific aspects – they all return the same structure, frontend can pick needed parts
@router.get("/sales/{dataset_id}", response_model=AnalyticsResponse)
def analytics_sales(dataset_id: int, db: Session = Depends(get_db)):
    return analytics_summary(dataset_id, db)

@router.get("/products/{dataset_id}", response_model=AnalyticsResponse)
def analytics_products(dataset_id: int, db: Session = Depends(get_db)):
    return analytics_summary(dataset_id, db)

@router.get("/customers/{dataset_id}", response_model=AnalyticsResponse)
def analytics_customers(dataset_id: int, db: Session = Depends(get_db)):
    return analytics_summary(dataset_id, db)

@router.get("/regions/{dataset_id}", response_model=AnalyticsResponse)
def analytics_regions(dataset_id: int, db: Session = Depends(get_db)):
    return analytics_summary(dataset_id, db)

