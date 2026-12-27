import json
from pathlib import Path
from typing import List
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy.orm import Session

from backend.app.database.connection import get_db
from backend.app.models.dataset import DatasetModel
from backend.app.models.chat_history import ChatMessageModel
from backend.app.schemas.dataset import DatasetResponse, DatasetListItem, ColumnMeta, SalesAnalytics, ValidationReport
from backend.app.utils.file_handler import validate_and_save_file, load_dataframe_from_path
from backend.app.utils.data_cleaner import analyze_columns
from backend.app.services.analytics_service import AnalyticsService
from backend.app.ai.rag_service import RagService
from backend.app.core.config import DATA_DIR

router = APIRouter(prefix="/datasets", tags=["datasets"])
rag_service = RagService()

@router.post("/upload", response_model=DatasetResponse)
async def upload_dataset(file: UploadFile = File(...), db: Session = Depends(get_db)):
    """Upload and process CSV or Excel sales datasets."""
    # 1. Save file
    saved_path = validate_and_save_file(file, DATA_DIR)
    file_size = saved_path.stat().st_size

    # 2. Read DataFrame
    df = load_dataframe_from_path(saved_path)
    if df.empty:
        raise HTTPException(status_code=400, detail="The uploaded file contains no data.")

    # 3. Analyze Columns & Clean
    columns_meta = analyze_columns(df)
    cols_json = json.dumps([c.model_dump() for c in columns_meta])

    # 4. Validation Report
    from backend.app.services.validation_service import generate_validation_report
    validation_report = generate_validation_report(df)
    validation_json = json.dumps(validation_report.model_dump())

    # 5. Compute Analytics & KPIs
    analytics = AnalyticsService.compute_sales_analytics(df)
    metrics_json = json.dumps(analytics.model_dump())

    # 5. Store in Database
    dataset_record = DatasetModel(
        filename=saved_path.name,
        file_path=str(saved_path),
        file_size_bytes=file_size,
        row_count=len(df),
        column_count=len(df.columns),
        columns_json=cols_json,
        summary_metrics_json=metrics_json,
        validation_report_json=validation_json,
    )
    db.add(dataset_record)
    db.commit()
    db.refresh(dataset_record)

    # 6. Index with ChromaDB RAG
    try:
        rag_service.index_dataset(
            dataset_id=dataset_record.id,
            df=df,
            metrics=analytics.model_dump()
        )
    except Exception as e:
        print(f"[RetailIQ] RAG Indexing notice: {e}")

    return DatasetResponse(
        id=dataset_record.id,
        filename=dataset_record.filename,
        file_size_bytes=dataset_record.file_size_bytes,
        row_count=dataset_record.row_count,
        column_count=dataset_record.column_count,
        columns=columns_meta,
        summary_metrics=analytics,
        validation_report=validation_report,
        created_at=dataset_record.created_at
    )

@router.get("", response_model=List[DatasetListItem])
def list_datasets(db: Session = Depends(get_db)):
    """List all uploaded datasets."""
    records = db.query(DatasetModel).order_by(DatasetModel.id.desc()).all()
    return records

@router.get("/{dataset_id}", response_model=DatasetResponse)
def get_dataset(dataset_id: int, db: Session = Depends(get_db)):
    """Get dataset metadata and full analytics."""
    record = db.query(DatasetModel).filter(DatasetModel.id == dataset_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Dataset not found")

    columns = [ColumnMeta(**c) for c in json.loads(record.columns_json)]
    metrics = SalesAnalytics(**json.loads(record.summary_metrics_json)) if record.summary_metrics_json else None

    validation = None
    if record.validation_report_json:
        try:
            val_data = json.loads(record.validation_report_json)
            if isinstance(val_data, dict) and val_data:
                validation = ValidationReport(**val_data)
        except Exception:
            validation = None
    return DatasetResponse(
        id=record.id,
        filename=record.filename,
        file_size_bytes=record.file_size_bytes,
        row_count=record.row_count,
        column_count=record.column_count,
        columns=columns,
        summary_metrics=metrics,
        validation_report=validation,
        created_at=record.created_at
    )

@router.get("/{dataset_id}/preview")
def preview_dataset(
    dataset_id: int,
    limit: int = 50,
    page: int = 1,
    search: str = "",
    sort_by: str = "",
    sort_dir: str = "asc",
    cleaned: bool = False,
    db: Session = Depends(get_db),
):
    """Get paginated, searchable, sortable rows of the dataset (raw or cleaned)."""
    record = db.query(DatasetModel).filter(DatasetModel.id == dataset_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Dataset not found")

    file_path = Path(record.file_path)
    if not file_path.exists():
        fallback_path = DATA_DIR / record.filename
        if fallback_path.exists():
            file_path = fallback_path
            record.file_path = str(fallback_path)
            db.commit()
        else:
            raise HTTPException(status_code=404, detail="Dataset file missing on disk")

    df = load_dataframe_from_path(file_path)
    if cleaned:
        from backend.app.utils.data_cleaner import standardize_dataframe
        df = standardize_dataframe(df).drop_duplicates()

    if search.strip():
        q = search.strip().lower()
        mask = df.astype(str).apply(lambda col: col.str.lower().str.contains(q, na=False)).any(axis=1)
        df = df[mask]

    if sort_by and sort_by in df.columns:
        df = df.sort_values(by=sort_by, ascending=(sort_dir.lower() != "desc"), na_position="last")

    total_rows = len(df)
    page = max(1, page)
    limit = max(1, min(limit, 500))
    start = (page - 1) * limit
    preview_df = df.iloc[start : start + limit].fillna("")

    return {
        "columns": list(preview_df.columns),
        "rows": preview_df.to_dict(orient="records"),
        "total_rows": total_rows,
        "page": page,
        "limit": limit,
    }


@router.get("/{dataset_id}/export-cleaned")
def export_cleaned_dataset(dataset_id: int, format: str = "csv", db: Session = Depends(get_db)):
    """Export a cleaned copy of the dataset as CSV or Excel without modifying the original."""
    import io
    from fastapi.responses import StreamingResponse
    from backend.app.utils.data_cleaner import standardize_dataframe

    record = db.query(DatasetModel).filter(DatasetModel.id == dataset_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Dataset not found")

    file_path = Path(record.file_path)
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Dataset file missing on disk")

    df_clean = standardize_dataframe(load_dataframe_from_path(file_path)).drop_duplicates()
    stem = Path(record.filename).stem

    if format.lower() == "xlsx":
        buf = io.BytesIO()
        df_clean.to_excel(buf, index=False)
        buf.seek(0)
        return StreamingResponse(
            buf,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename={stem}_cleaned.xlsx"},
        )

    csv_bytes = df_clean.to_csv(index=False).encode("utf-8")
    return StreamingResponse(
        io.BytesIO(csv_bytes),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={stem}_cleaned.csv"},
    )

@router.delete("/{dataset_id}")
def delete_dataset(dataset_id: int, db: Session = Depends(get_db)):
    """Delete a dataset and its records."""
    record = db.query(DatasetModel).filter(DatasetModel.id == dataset_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Dataset not found")

    # Delete physical file if exists
    try:
        Path(record.file_path).unlink(missing_ok=True)
    except Exception:
        pass

    # Delete chat history and dataset record
    db.query(ChatMessageModel).filter(ChatMessageModel.dataset_id == dataset_id).delete()
    db.delete(record)
    db.commit()

    return {"message": "Dataset successfully deleted", "id": dataset_id}

