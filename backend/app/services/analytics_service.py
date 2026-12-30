from typing import Dict, Any, List, Optional
import pandas as pd
import numpy as np
from backend.app.utils.data_cleaner import detect_column_role, standardize_dataframe
from backend.app.schemas.dataset import SalesKpiSummary, SalesAnalytics

class AnalyticsService:

    @staticmethod
    def compute_sales_analytics(df: pd.DataFrame) -> SalesAnalytics:
        df_clean = standardize_dataframe(df)

        # Identify key columns with smart priority
        sales_col = None
        qty_col = None
        date_col = None
        product_col = None
        category_col = None
        region_col = None
        unit_price_col = None

        # 1. Look for explicit total sales columns first
        for col in df_clean.columns:
            clean_name = str(col).lower().replace(" ", "_").replace("-", "_")
            if any(p in clean_name for p in ["total_amount", "total_sales", "totalsales", "net_sales", "gross_sales", "sales_amount"]):
                sales_col = col
                break

        # 2. If not found, look for general sales / revenue / amount (excluding discounts and unit rates)
        if not sales_col:
            for col in df_clean.columns:
                clean_name = str(col).lower()
                if any(p in clean_name for p in ["revenue", "sales", "total", "amount"]) and not any(neg in clean_name for neg in ["discount", "unit", "cost", "tax", "id", "percent", "pct"]):
                    sales_col = col
                    break

        # 3. Detect remaining semantic roles
        for col in df_clean.columns:
            role = detect_column_role(str(col), str(df_clean[col].dtype))
            if role == "quantity" and not qty_col:
                qty_col = col
            elif role == "date" and not date_col:
                date_col = col
            elif role == "product" and not product_col:
                product_col = col
            elif role == "category" and not category_col:
                category_col = col
            elif role in ["region", "payment"] and not region_col:
                region_col = col
            elif role == "unit_price" and not unit_price_col:
                unit_price_col = col

        # 4. If still no total sales col, but quantity and unit_price exist, compute it
        if not sales_col and unit_price_col and qty_col:
            df_clean["_computed_sales"] = (
                pd.to_numeric(df_clean[qty_col], errors="coerce").fillna(0) *
                pd.to_numeric(df_clean[unit_price_col], errors="coerce").fillna(0)
            )
            sales_col = "_computed_sales"

        # Fallback numeric column for sales if not explicitly named
        if not sales_col:
            numeric_cols = df_clean.select_dtypes(include=[np.number]).columns
            if len(numeric_cols) > 0:
                sales_col = numeric_cols[0]

        # Total revenue, units, and AOV using verified calculation engine
        from backend.app.services.calculation_engine import RetailCalculationEngine
        engine = RetailCalculationEngine(df)
        total_revenue = engine.get_total_revenue()
        total_units = int(engine.get_total_quantity_sold())
        avg_order_val = engine.get_average_order_value()

        order_col = engine.roles.get("order_id")
        if order_col and order_col in df.columns:
            valid_orders = df[order_col].dropna().astype(str).str.strip()
            total_orders = int(valid_orders[valid_orders != ""].nunique())
        else:
            total_orders = len(df)

        # Unique counts
        total_products = int(df_clean[product_col].nunique()) if product_col else 0
        total_categories = int(df_clean[category_col].nunique()) if category_col else 0

        # Date range
        date_start = None
        date_end = None
        if date_col:
            try:
                date_series = pd.to_datetime(df_clean[date_col], errors="coerce").dropna()
                if not date_series.empty:
                    date_start = str(date_series.min().strftime("%Y-%m-%d"))
                    date_end = str(date_series.max().strftime("%Y-%m-%d"))
            except Exception:
                pass

        kpis = SalesKpiSummary(
            total_revenue=round(total_revenue, 2),
            total_units_sold=total_units,
            total_orders=total_orders,
            average_order_value=round(avg_order_val, 2),
            total_products=total_products,
            total_categories=total_categories,
            date_range_start=date_start,
            date_range_end=date_end,
        )

        # Revenue trend
        revenue_trend = []
        if date_col and sales_col:
            try:
                temp_df = df_clean.copy()
                temp_df["_dt"] = pd.to_datetime(temp_df[date_col], errors="coerce")
                temp_df = temp_df.dropna(subset=["_dt"])
                # Group by Month or Date depending on range
                temp_df["period"] = temp_df["_dt"].dt.to_period("M").astype(str)
                trend_grouped = temp_df.groupby("period")[sales_col].sum().reset_index()
                trend_grouped = trend_grouped.sort_values("period")
                for _, row in trend_grouped.iterrows():
                    revenue_trend.append({
                        "period": str(row["period"]),
                        "sales": round(float(row[sales_col]), 2)
                    })
            except Exception:
                pass

        # If date trend is empty or invalid, fallback to segmented index chunks
        if not revenue_trend and sales_col:
            chunk_size = max(1, len(df_clean) // 10)
            for i in range(0, len(df_clean), chunk_size):
                chunk = df_clean.iloc[i : i + chunk_size]
                revenue_trend.append({
                    "period": f"Batch {i // chunk_size + 1}",
                    "sales": round(float(chunk[sales_col].sum()), 2)
                })

        # Category breakdown
        category_breakdown = []
        if category_col and sales_col:
            cat_grouped = df_clean.groupby(category_col)[sales_col].sum().reset_index()
            cat_grouped = cat_grouped.sort_values(by=sales_col, ascending=False).head(8)
            for _, row in cat_grouped.iterrows():
                category_breakdown.append({
                    "category": str(row[category_col]),
                    "revenue": round(float(row[sales_col]), 2)
                })

        # Top products
        top_products = []
        if product_col and sales_col:
            agg_dict = {sales_col: "sum"}
            if qty_col:
                agg_dict[qty_col] = "sum"
            prod_grouped = df_clean.groupby(product_col).agg(agg_dict).reset_index()
            prod_grouped = prod_grouped.sort_values(by=sales_col, ascending=False).head(10)
            for _, row in prod_grouped.iterrows():
                units = 1
                if qty_col in row and pd.notna(row[qty_col]):
                    try:
                        units = int(float(row[qty_col]))
                    except (ValueError, TypeError):
                        units = 1
                top_products.append({
                    "product": str(row[product_col]),
                    "revenue": round(float(row[sales_col]), 2),
                    "units": units
                })

        # Payment or Region breakdown
        payment_or_region_breakdown = []
        if region_col and sales_col:
            reg_grouped = df_clean.groupby(region_col)[sales_col].sum().reset_index()
            reg_grouped = reg_grouped.sort_values(by=sales_col, ascending=False).head(6)
            for _, row in reg_grouped.iterrows():
                payment_or_region_breakdown.append({
                    "name": str(row[region_col]),
                    "value": round(float(row[sales_col]), 2)
                })

        return SalesAnalytics(
            kpis=kpis,
            revenue_trend=revenue_trend,
            category_breakdown=category_breakdown,
            top_products=top_products,
            payment_or_region_breakdown=payment_or_region_breakdown
        )

