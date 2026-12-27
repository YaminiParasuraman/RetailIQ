from typing import Any, Dict, List
import numpy as np
import pandas as pd

from backend.app.utils.data_cleaner import detect_column_role, standardize_dataframe


class AnomalyDetectionService:
    """Statistical Z-score sales anomaly detection."""

    @staticmethod
    def detect(df: pd.DataFrame, z_threshold: float = 2.5) -> Dict[str, Any]:
        df_clean = standardize_dataframe(df)
        date_col = next((c for c in df_clean.columns if detect_column_role(str(c), str(df_clean[c].dtype)) == "date"), None)
        sales_col = next((c for c in df_clean.columns if detect_column_role(str(c), str(df_clean[c].dtype)) == "sales"), None)

        if not sales_col or len(df_clean) < 5:
            return {
                "sufficient_data": False,
                "warning": "Insufficient sales records for anomaly detection.",
                "anomalies": [],
            }

        work = df_clean.copy()
        work[sales_col] = pd.to_numeric(work[sales_col], errors="coerce").fillna(0.0)
        if date_col:
            work[date_col] = pd.to_datetime(work[date_col], errors="coerce")
            series = work.dropna(subset=[date_col]).groupby(work[date_col].dt.strftime("%Y-%m-%d"))[sales_col].sum()
        else:
            series = work[sales_col]

        vals = series.to_numpy(dtype=float)
        mean = float(np.mean(vals))
        std = float(np.std(vals))
        if std == 0:
            return {"sufficient_data": True, "anomalies": [], "mean": round(mean, 2), "std": 0.0}

        anomalies: List[Dict[str, Any]] = []
        for idx, val in series.items():
            z = (float(val) - mean) / std
            if abs(z) >= z_threshold:
                anomalies.append({
                    "period_or_row": str(idx),
                    "value": round(float(val), 2),
                    "z_score": round(z, 2),
                    "direction": "spike" if z > 0 else "drop",
                    "explanation": f"Sales of {val:,.2f} deviated by {z:+.2f} standard deviations from the mean ({mean:,.2f}).",
                })

        return {
            "sufficient_data": True,
            "model": f"Statistical Z-Score (|z| >= {z_threshold})",
            "mean": round(mean, 2),
            "std": round(std, 2),
            "anomalies": anomalies[:20],
        }
