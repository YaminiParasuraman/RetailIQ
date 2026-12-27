import json
from datetime import datetime
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session

from backend.app.database.connection import get_db
from backend.app.models.dataset import DatasetModel
from backend.app.core.config import REPORTS_DIR

router = APIRouter(prefix="/reports", tags=["reports"])

@router.get("/{dataset_id}/export")
def export_report_markdown(dataset_id: int, db: Session = Depends(get_db)):
    """Generate and return a markdown executive summary report."""
    dataset = db.query(DatasetModel).filter(DatasetModel.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")

    metrics = json.loads(dataset.summary_metrics_json) if dataset.summary_metrics_json else {}
    kpis = metrics.get("kpis", {})
    top_products = metrics.get("top_products", [])
    categories = metrics.get("category_breakdown", [])
    trends = metrics.get("revenue_trend", [])

    is_inr = "inr" in dataset.filename.lower()
    cur = "₹" if is_inr else "$"

    report_lines = [
        f"# RetailIQ Executive Sales Analysis Report",
        f"**Dataset:** `{dataset.filename}`  ",
        f"**Generated:** {datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S UTC')}  ",
        f"**Total Transactions:** {dataset.row_count:,}  ",
        "",
        "## Key Performance Indicators (KPIs)",
        f"- **Total Revenue:** {cur}{kpis.get('total_revenue', 0):,.2f}",
        f"- **Total Units Sold:** {kpis.get('total_units_sold', 0):,}",
        f"- **Average Order Value (AOV):** {cur}{kpis.get('average_order_value', 0):,.2f}",
        f"- **Active Products:** {kpis.get('total_products', 0)}",
        f"- **Active Categories:** {kpis.get('total_categories', 0)}",
        f"- **Timeline Span:** {kpis.get('date_range_start', 'N/A')} to {kpis.get('date_range_end', 'N/A')}",
        "",
        "## Top Performing Products",
        f"| Rank | Product | Revenue ({cur}) | Units Sold |",
        "|---|---|---|---|",
    ]

    for i, p in enumerate(top_products[:10], 1):
        report_lines.append(f"| {i} | {p.get('product')} | {cur}{p.get('revenue', 0):,.2f} | {p.get('units', 0):,} |")

    report_lines.extend([
        "",
        "## Category Distribution",
        f"| Category | Revenue ({cur}) |",
        "|---|---|",
    ])
    for c in categories:
        report_lines.append(f"| {c.get('category')} | {cur}{c.get('revenue', 0):,.2f} |")

    report_lines.extend([
        "",
        "## Revenue Trends",
        "| Period | Revenue |",
        "|---|---|",
    ])
    for t in trends:
        report_lines.append(f"| {t.get('period')} | ${t.get('sales', 0):,.2f} |")

    report_content = "\n".join(report_lines)

    # Save to reports directory
    report_filename = f"report_dataset_{dataset_id}_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.md"
    report_path = REPORTS_DIR / report_filename
    with open(report_path, "w", encoding="utf-8") as f:
        f.write(report_content)

    return Response(
        content=report_content,
        media_type="text/markdown",
        headers={"Content-Disposition": f"attachment; filename={report_filename}"}
    )


@router.get("/notifications/{dataset_id}")
def get_dataset_notifications(
    dataset_id: int,
    min_revenue_threshold: float = Query(0.0, ge=0.0),
    db: Session = Depends(get_db),
):
    """Evaluate business alert rules and return in-app notifications."""
    from pathlib import Path
    from backend.app.utils.file_handler import load_dataframe_from_path
    from backend.app.services.notification_service import NotificationService

    dataset = db.query(DatasetModel).filter(DatasetModel.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    df = load_dataframe_from_path(Path(dataset.file_path))
    return NotificationService.evaluate_alerts(dataset_id, df, min_revenue_threshold=min_revenue_threshold)


@router.post("/schedule/{dataset_id}")
def schedule_report(
    dataset_id: int,
    background_tasks: BackgroundTasks,
    frequency: str = Query("weekly"),
    db: Session = Depends(get_db),
):
    """Register a timezone-aware scheduled report without blocking the HTTP request."""
    from backend.app.services.notification_service import NotificationService

    dataset = db.query(DatasetModel).filter(DatasetModel.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    res = NotificationService.register_schedule(dataset_id, frequency)
    if res.get("scheduled"):
        background_tasks.add_task(lambda: None)
    return res

