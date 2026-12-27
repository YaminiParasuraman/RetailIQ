from typing import Any, Dict, List
import numpy as np
import pandas as pd

from backend.app.utils.data_cleaner import detect_column_role, standardize_dataframe


class CustomerSegmentationService:
    """Reproducible RFM + K-Means customer segmentation (NumPy, seed=42)."""

    @staticmethod
    def segment(df: pd.DataFrame, n_clusters: int = 4) -> Dict[str, Any]:
        df_clean = standardize_dataframe(df)
        cust_col = next((c for c in df_clean.columns if detect_column_role(str(c), str(df_clean[c].dtype)) == "customer"), None)
        date_col = next((c for c in df_clean.columns if detect_column_role(str(c), str(df_clean[c].dtype)) == "date"), None)
        sales_col = next((c for c in df_clean.columns if detect_column_role(str(c), str(df_clean[c].dtype)) == "sales"), None)
        order_col = next((c for c in df_clean.columns if detect_column_role(str(c), str(df_clean[c].dtype)) == "order_id"), None)

        if not cust_col or not sales_col:
            return {
                "sufficient_data": False,
                "warning": "Customer and sales columns are required for RFM segmentation.",
                "segments": [],
            }

        work = df_clean.dropna(subset=[cust_col]).copy()
        work[sales_col] = pd.to_numeric(work[sales_col], errors="coerce").fillna(0.0)
        if date_col:
            work[date_col] = pd.to_datetime(work[date_col], errors="coerce")
            ref_date = work[date_col].max()
            recency_series = work.groupby(cust_col)[date_col].apply(lambda s: (ref_date - s.max()).days if s.notna().any() else 0)
        else:
            recency_series = pd.Series(0, index=work[cust_col].unique())

        freq_series = work.groupby(cust_col)[order_col].nunique() if order_col else work.groupby(cust_col).size()
        monetary_series = work.groupby(cust_col)[sales_col].sum()

        rfm = pd.DataFrame({
            "customer": monetary_series.index.astype(str),
            "recency": recency_series.reindex(monetary_series.index).fillna(0).to_numpy(dtype=float),
            "frequency": freq_series.reindex(monetary_series.index).fillna(1).to_numpy(dtype=float),
            "monetary": monetary_series.to_numpy(dtype=float),
        })

        if len(rfm) < 4:
            return {
                "sufficient_data": False,
                "warning": f"Need at least 4 unique customers for clustering (found {len(rfm)}).",
                "segments": [],
            }

        k = min(n_clusters, len(rfm))
        X = rfm[["recency", "frequency", "monetary"]].to_numpy(dtype=float)
        stds = np.where(X.std(axis=0) == 0, 1.0, X.std(axis=0))
        X_norm = (X - X.mean(axis=0)) / stds

        rng = np.random.default_rng(42)
        centroids = X_norm[rng.choice(len(X_norm), size=k, replace=False)]
        labels = np.zeros(len(X_norm), dtype=int)
        for _ in range(25):
            dists = np.linalg.norm(X_norm[:, None, :] - centroids[None, :, :], axis=2)
            new_labels = np.argmin(dists, axis=1)
            if np.array_equal(labels, new_labels):
                break
            labels = new_labels
            for i in range(k):
                pts = X_norm[labels == i]
                if len(pts) > 0:
                    centroids[i] = pts.mean(axis=0)

        rfm["cluster"] = labels
        summary = rfm.groupby("cluster").agg(
            customer_count=("customer", "count"),
            avg_recency=("recency", "mean"),
            avg_frequency=("frequency", "mean"),
            avg_monetary=("monetary", "mean"),
        ).reset_index().sort_values("avg_monetary", ascending=False)

        tier_names = ["Champions", "Loyal Customers", "Potential Loyalists", "At Risk / Low Spend"]
        segments: List[Dict[str, Any]] = []
        for idx, (_, row) in enumerate(summary.iterrows()):
            segments.append({
                "label": tier_names[idx] if idx < len(tier_names) else f"Segment {idx + 1}",
                "customer_count": int(row["customer_count"]),
                "avg_recency_days": round(float(row["avg_recency"]), 1),
                "avg_frequency": round(float(row["avg_frequency"]), 2),
                "avg_monetary": round(float(row["avg_monetary"]), 2),
            })

        return {
            "sufficient_data": True,
            "model": "K-Means (k=4, seed=42)",
            "total_customers": int(len(rfm)),
            "segments": segments,
        }
