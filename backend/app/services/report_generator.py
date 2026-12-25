import io
import os
import pandas as pd
import matplotlib.pyplot as plt
from datetime import datetime
from typing import Dict, List, Optional
from reportlab.lib.pagesizes import LETTER
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image
from backend.app.services.profit_optimizer_service import ProfitOptimizerService

# ---------------------------------------------------------------------------
# Helper functions – all calculations are performed **directly** on the DataFrame.
# ---------------------------------------------------------------------------

def _extract_columns(df: pd.DataFrame) -> Dict[str, Optional[str]]:
    """Detect the column names used throughout the report.
    Returns a mapping for sales, profit, product, category, customer, region,
    date, discount.
    """
    from backend.app.utils.data_cleaner import detect_column_role, standardize_dataframe

    df_clean = standardize_dataframe(df)
    roles = {
        "sales": None,
        "profit": None,
        "product": None,
        "category": None,
        "customer": None,
        "region": None,
        "date": None,
        "discount": None,
    }
    for col in df_clean.columns:
        role = detect_column_role(str(col), str(df_clean[col].dtype))
        if role in roles and roles[role] is None:
            roles[role] = col
    return roles


def _apply_filters(df: pd.DataFrame, cols: Dict[str, Optional[str]],
                   date_range: Optional[tuple] = None,
                   category_filter: Optional[List[str]] = None) -> pd.DataFrame:
    """Apply optional date and category filters.
    date_range -> (start, end) as "YYYY-MM-DD" strings.
    """
    df_f = df.copy()
    if date_range and cols.get("date"):
        start, end = date_range
        df_f[cols["date"]] = pd.to_datetime(df_f[cols["date"]], errors="coerce")
        if start:
            df_f = df_f[df_f[cols["date"]] >= pd.to_datetime(start)]
        if end:
            df_f = df_f[df_f[cols["date"]] <= pd.to_datetime(end)]
    if category_filter and cols.get("category"):
        df_f = df_f[df_f[cols["category"]].isin(category_filter)]
    return df_f

# ---------------------------------------------------------------------------
# Chart generation utilities – return the path to a temporary PNG image.
# ---------------------------------------------------------------------------

def _save_chart(fig: plt.Figure, fname: str) -> str:
    img_path = os.path.join(os.getenv("TEMP", "."), fname)
    fig.savefig(img_path, bbox_inches="tight")
    plt.close(fig)
    return img_path

def _monthly_sales_chart(df: pd.DataFrame, sales_col: str, date_col: str) -> str:
    df = df.copy()
    df[date_col] = pd.to_datetime(df[date_col], errors="coerce")
    monthly = df.groupby(df[date_col].dt.to_period("M"))[sales_col].sum().reset_index()
    monthly["period"] = monthly[date_col].astype(str)
    fig, ax = plt.subplots(figsize=(6, 3))
    ax.plot(monthly["period"], monthly[sales_col], marker="o")
    ax.set_title("Monthly Sales")
    ax.set_xlabel("Month")
    ax.set_ylabel("Revenue")
    ax.tick_params(axis="x", rotation=45)
    return _save_chart(fig, f"monthly_{datetime.utcnow().timestamp()}.png")

def _top_products_chart(df: pd.DataFrame, product_col: str, sales_col: str) -> str:
    top = (
        df.groupby(product_col)[sales_col]
        .sum()
        .nlargest(5)
        .reset_index()
    )
    fig, ax = plt.subplots(figsize=(5, 3))
    ax.barh(top[product_col], top[sales_col], color="#4f46e5")
    ax.invert_yaxis()
    ax.set_title("Top 5 Products by Revenue")
    ax.set_xlabel("Revenue")
    return _save_chart(fig, f"topprod_{datetime.utcnow().timestamp()}.png")

# ---------------------------------------------------------------------------
# Main public functions – produce binary streams for PDF/Excel.
# ---------------------------------------------------------------------------

def generate_pdf_report(df: pd.DataFrame, dataset_meta: Dict, 
                         date_range: Optional[tuple] = None,
                         category_filter: Optional[List[str]] = None) -> bytes:
    """Create a PDF report and return it as a ``bytes`` object.
    ``dataset_meta`` expects keys like ``filename`` and ``row_count``.
    """
    cols = _extract_columns(df)
    df_f = _apply_filters(df, cols, date_range, category_filter)
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=LETTER, rightMargin=30, leftMargin=30,
                            topMargin=30, bottomMargin=18)
    styles = getSampleStyleSheet()
    elements = []

    # Title block -----------------------------------------------------------
    title = Paragraph(f"<b>RetailIQ Report – {dataset_meta.get('filename','Unnamed')}</b>", styles['Title'])
    elements.append(title)
    elements.append(Spacer(1, 12))
    gen_time = datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S UTC')
    elements.append(Paragraph(f"Generated: {gen_time}", styles['Normal']))
    elements.append(Spacer(1, 12))

    # Overall KPIs ----------------------------------------------------------
    if cols.get('sales') and cols.get('profit'):
        total_rev = float(df_f[cols['sales']].sum())
        total_prof = float(df_f[cols['profit']].sum())
        avg_order = total_rev / max(len(df_f), 1)
        elements.append(Paragraph("<b>Key Performance Indicators</b>", styles['Heading2']))
        kpi_data = [
            ['Total Revenue', f"${total_rev:,.2f}"],
            ['Total Profit', f"${total_prof:,.2f}"],
            ['Average Order Value', f"${avg_order:,.2f}"],
        ]
        t = Table(kpi_data, hAlign='LEFT')
        t.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.lightgrey),
            ('TEXTCOLOR', (0,0), (-1,-1), colors.black),
            ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
            ('BOTTOMPADDING', (0,0), (-1,0), 6),
            ('GRID', (0,0), (-1,-1), 0.25, colors.grey),
        ]))
        elements.append(t)
        elements.append(Spacer(1, 12))

    # Monthly sales chart ---------------------------------------------------
    if cols.get('sales') and cols.get('date'):
        img_path = _monthly_sales_chart(df_f, cols['sales'], cols['date'])
        elements.append(Paragraph("<b>Monthly Sales Trend</b>", styles['Heading2']))
        elements.append(Image(img_path, width=460, height=200))
        elements.append(Spacer(1, 12))
        os.remove(img_path)

    # Product performance table --------------------------------------------
    if cols.get('product') and cols.get('sales'):
        prod_grp = df_f.groupby(cols['product']).agg({cols['sales']:'sum', cols['profit']:'sum'}).reset_index()
        prod_grp = prod_grp.sort_values(by=cols['sales'], ascending=False).head(10)
        data = [["Product", "Revenue", "Profit"]]
        for _, r in prod_grp.iterrows():
            data.append([str(r[cols['product']]), f"${r[cols['sales']]:,.2f}", f"${r[cols['profit']]:,.2f}"])
        elements.append(Paragraph("<b>Top 10 Products</b>", styles['Heading2']))
        t = Table(data, hAlign='LEFT')
        t.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.lightgrey),
            ('GRID', (0,0), (-1,-1), 0.25, colors.grey),
        ]))
        elements.append(t)
        elements.append(Spacer(1, 12))
        # Add bar chart for top products
        img_path = _top_products_chart(df_f, cols['product'], cols['sales'])
        elements.append(Image(img_path, width=460, height=200))
        os.remove(img_path)

    # Category performance ---------------------------------------------------
    if cols.get('category') and cols.get('sales'):
        cat_grp = df_f.groupby(cols['category']).agg({cols['sales']:'sum', cols['profit']:'sum'}).reset_index()
        cat_grp = cat_grp.sort_values(by=cols['sales'], ascending=False)
        data = [["Category", "Revenue", "Profit"]]
        for _, r in cat_grp.iterrows():
            data.append([str(r[cols['category']]), f"${r[cols['sales']]:,.2f}", f"${r[cols['profit']]:,.2f}"])
        elements.append(Paragraph("<b>Category Performance</b>", styles['Heading2']))
        t = Table(data, hAlign='LEFT')
        t.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.lightgrey),
            ('GRID', (0,0), (-1,-1), 0.25, colors.grey),
        ]))
        elements.append(t)
        elements.append(Spacer(1, 12))

    # Discount analysis ------------------------------------------------------
    if cols.get('discount') and cols.get('product'):
        disc_grp = df_f.groupby(cols['product']).agg({cols['discount']:'mean', cols['sales']:'sum'}).reset_index()
        disc_grp = disc_grp.sort_values(by=cols['discount'], ascending=False).head(5)
        data = [["Product", "Avg Discount", "Revenue"]]
        for _, r in disc_grp.iterrows():
            data.append([str(r[cols['product']]), f"{r[cols['discount']]*100:.1f}%", f"${r[cols['sales']]:,.2f}"])
        elements.append(Paragraph("<b>Products with Highest Average Discount</b>", styles['Heading2']))
        t = Table(data, hAlign='LEFT')
        t.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.lightgrey),
            ('GRID', (0,0), (-1,-1), 0.25, colors.grey),
        ]))
        elements.append(t)
        elements.append(Spacer(1, 12))

    # Profit Optimizer recommendations --------------------------------------
    elements.append(Paragraph("<b>Profit Optimizer Recommendations</b>", styles['Heading2']))
    opt_payload = ProfitOptimizerService.analyze(df_f)
    recs = opt_payload.get('recommendations', [])
    if not recs:
        elements.append(Paragraph("No actionable recommendations could be generated.", styles['Normal']))
    else:
        for rec in recs[:10]:  # limit to first 10 for readability
            txt = f"• <b>{rec['entity']}</b>: Revenue ${rec['revenue']:,} – Profit ${rec['profit']:,}"
            if rec.get('margin') is not None:
                txt += f" – Margin {rec['margin']:.2f}%"
            txt += f" – {rec['reason']} → <i>{rec['action']}</i>"
            elements.append(Paragraph(txt, styles['Normal']))
    elements.append(Spacer(1, 12))

    # Build PDF
    doc.build(elements)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes


def generate_excel_report(df: pd.DataFrame, dataset_meta: Dict,
                           date_range: Optional[tuple] = None,
                           category_filter: Optional[List[str]] = None) -> bytes:
    """Create an Excel workbook with the required sheets. Returns ``bytes``.
    The workbook uses ``xlsxwriter`` for better formatting.
    """
    cols = _extract_columns(df)
    df_f = _apply_filters(df, cols, date_range, category_filter)

    output = io.BytesIO()
    with pd.ExcelWriter(output, engine='xlsxwriter') as writer:
        workbook = writer.book
        # Common formats ---------------------------------------------------
        money_fmt = workbook.add_format({'num_format': '$#,##0.00'})
        percent_fmt = workbook.add_format({'num_format': '0.00%'})
        header_fmt = workbook.add_format({'bold': True, 'bg_color': '#DCE6F1', 'border': 1})

        # 1. Sales Summary -------------------------------------------------
        if cols.get('sales') and cols.get('profit'):
            summary = pd.DataFrame({
                'Metric': ['Total Revenue', 'Total Profit', 'Average Order Value'],
                'Value': [df_f[cols['sales']].sum(), df_f[cols['profit']].sum(),
                          df_f[cols['sales']].sum() / max(len(df_f), 1)]
            })
            summary.to_excel(writer, sheet_name='Sales Summary', index=False, header=False)
            ws = writer.sheets['Sales Summary']
            ws.set_column('A:A', 25)
            ws.set_column('B:B', 18, money_fmt)
            ws.write('A1', 'Metric', header_fmt)
            ws.write('B1', 'Value', header_fmt)

        # 2. Product Analysis --------------------------------------------
        if cols.get('product') and cols.get('sales'):
            prod = (
                df_f.groupby(cols['product'])
                .agg({cols['sales']:'sum', cols['profit']:'sum'})
                .reset_index()
                .rename(columns={cols['sales']:'Revenue', cols['profit']:'Profit', cols['product']:'Product'})
            )
            prod.to_excel(writer, sheet_name='Product Analysis', index=False)
            ws = writer.sheets['Product Analysis']
            ws.set_column('A:A', 30)
            ws.set_column('B:C', 18, money_fmt)
            # Add a bar chart for top 5 products
            chart = workbook.add_chart({'type': 'column'})
            chart.add_series({
                'name': 'Revenue',
                'categories': f"='Product Analysis'!$A$2:$A${len(prod)+1}",
                'values': f"='Product Analysis'!$B$2:$B${len(prod)+1}",
                'fill': {'color': '#4f46e5'},
            })
            chart.set_title({'name': 'Product Revenue'})
            chart.set_x_axis({'name': 'Product'})
            chart.set_y_axis({'name': 'Revenue', 'num_format': '$#,##0'})
            ws.insert_chart('E2', chart, {'x_scale': 1.5, 'y_scale': 1.2})

        # 3. Category Analysis -------------------------------------------
        if cols.get('category') and cols.get('sales'):
            cat = (
                df_f.groupby(cols['category'])
                .agg({cols['sales']:'sum', cols['profit']:'sum'})
                .reset_index()
                .rename(columns={cols['sales']:'Revenue', cols['profit']:'Profit', cols['category']:'Category'})
            )
            cat.to_excel(writer, sheet_name='Category Analysis', index=False)
            ws = writer.sheets['Category Analysis']
            ws.set_column('A:A', 25)
            ws.set_column('B:C', 18, money_fmt)

        # 4. Customer Analysis -------------------------------------------
        if cols.get('customer') and cols.get('sales'):
            cust = (
                df_f.groupby(cols['customer'])
                .agg({cols['sales']:'sum', cols['profit']:'sum'})
                .reset_index()
                .rename(columns={cols['sales']:'Revenue', cols['profit']:'Profit', cols['customer']:'Customer'})
            )
            cust.to_excel(writer, sheet_name='Customer Analysis', index=False)
            ws = writer.sheets['Customer Analysis']
            ws.set_column('A:A', 30)
            ws.set_column('B:C', 18, money_fmt)

        # 5. Regional Analysis -------------------------------------------
        if cols.get('region') and cols.get('sales'):
            reg = (
                df_f.groupby(cols['region'])
                .agg({cols['sales']:'sum', cols['profit']:'sum'})
                .reset_index()
                .rename(columns={cols['sales']:'Revenue', cols['profit']:'Profit', cols['region']:'Region'})
            )
            reg.to_excel(writer, sheet_name='Regional Analysis', index=False)
            ws = writer.sheets['Regional Analysis']
            ws.set_column('A:A', 20)
            ws.set_column('B:C', 18, money_fmt)

        # 6. Monthly Trends ----------------------------------------------
        if cols.get('sales') and cols.get('date'):
            df_f[cols['date']] = pd.to_datetime(df_f[cols['date']], errors='coerce')
            monthly = (
                df_f.groupby(df_f[cols['date']].dt.to_period('M'))[cols['sales']]
                .sum()
                .reset_index()
                .rename(columns={cols['sales']:'Revenue', cols['date']:'Month'})
            )
            monthly['Month'] = monthly['Month'].astype(str)
            monthly.to_excel(writer, sheet_name='Monthly Trends', index=False)
            ws = writer.sheets['Monthly Trends']
            ws.set_column('A:A', 15)
            ws.set_column('B:B', 18, money_fmt)

        # 7. Profit Analysis (margin per product) ------------------------
        if cols.get('product') and cols.get('sales') and cols.get('profit'):
            profit_df = (
                df_f.groupby(cols['product'])
                .agg({cols['sales']:'sum', cols['profit']:'sum'})
                .reset_index()
                .rename(columns={cols['sales']:'Revenue', cols['profit']:'Profit', cols['product']:'Product'})
            )
            profit_df['Margin'] = profit_df.apply(
                lambda r: (r['Profit'] / r['Revenue']) if r['Revenue'] else None,
                axis=1,
            )
            profit_df.to_excel(writer, sheet_name='Profit Analysis', index=False)
            ws = writer.sheets['Profit Analysis']
            ws.set_column('A:A', 30)
            ws.set_column('B:C', 18, money_fmt)
            ws.set_column('D:D', 12, percent_fmt)

        # 8. Recommendations (from optimizer) ----------------------------
        opt = ProfitOptimizerService.analyze(df_f)
        recs = opt.get('recommendations', [])
        if recs:
            rec_df = pd.DataFrame([{
                'Entity': r['entity'],
                'Revenue': r['revenue'],
                'Profit': r['profit'],
                'Margin %': r['margin'],
                'Reason': r['reason'],
                'Action': r['action']
            } for r in recs])
            rec_df.to_excel(writer, sheet_name='Recommendations', index=False)
            ws = writer.sheets['Recommendations']
            ws.set_column('A:A', 30)
            ws.set_column('B:C', 18, money_fmt)
            ws.set_column('D:D', 12, percent_fmt)
            ws.set_column('E:F', 40)

    # Return bytes
    excel_bytes = output.getvalue()
    output.close()
    return excel_bytes
