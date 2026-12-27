from typing import Any, Dict, List
import math
import numpy as np
import pandas as pd

from backend.app.utils.data_cleaner import detect_column_role, standardize_dataframe


class ForecastingService:
    """Chronological baseline & linear-trend sales forecasting service."""

    @staticmethod
    def generate_forecast(
        df: pd.DataFrame,
        granularity: str = "daily",
        horizon: int = 30,
    ) -> Dict[str, Any]:
        df_clean = standardize_dataframe(df)
        date_col = next(
            (c for c in df_clean.columns if detect_column_role(str(c), str(df_clean[c].dtype)) == "date"),
            None,
        )
        sales_col = next(
            (c for c in df_clean.columns if detect_column_role(str(c), str(df_clean[c].dtype)) == "sales"),
            None,
        )

        warnings: List[str] = []
        if not date_col or not sales_col:
            return {
                "granularity": granularity,
                "horizon": horizon,
                "sufficient_data": False,
                "warnings": ["Dataset must contain both a date column and a sales/revenue column for forecasting."],
                "historical": [],
                "forecast": [],
                "evaluation": None,
                "disclaimer": "Forecasts are statistical estimates, not guaranteed outcomes.",
            }

        ts = df_clean[[date_col, sales_col]].copy()
        ts[date_col] = pd.to_datetime(ts[date_col], errors="coerce")
        ts[sales_col] = pd.to_numeric(ts[sales_col], errors="coerce").fillna(0.0)
        ts = ts.dropna(subset=[date_col]).sort_values(date_col)

        freq_map = {"daily": "D", "weekly": "W", "monthly": "ME"}
        freq = freq_map.get(granularity.lower(), "D")
        agg = ts.set_index(date_col)[sales_col].resample(freq).sum().reset_index()
        agg.columns = ["period", "actual"]

        if len(agg) < 6:
            warnings.append(
                f"Insufficient historical periods ({len(agg)} {granularity} points). At least 6 periods are recommended."
            )
            return {
                "granularity": granularity,
                "horizon": horizon,
                "sufficient_data": False,
                "warnings": warnings,
                "historical": [
                    {"period": r["period"].strftime("%Y-%m-%d"), "actual": round(float(r["actual"]), 2)}
                    for _, r in agg.iterrows()
                ],
                "forecast": [],
                "evaluation": None,
                "disclaimer": "Forecasts are statistical estimates, not guaranteed outcomes.",
            }

        # Chronological 80/20 train/test split (no leakage)
        split_idx = max(4, int(len(agg) * 0.8))
        train = agg.iloc[:split_idx]
        test = agg.iloc[split_idx:]

        y_train = train["actual"].to_numpy(dtype=float)
        x_train = np.arange(len(y_train), dtype=float)
        slope, intercept = np.polyfit(x_train, y_train, 1)

        # Evaluate on chronological test set
        mae, rmse, mape = 0.0, 0.0, 0.0
        if len(test) > 0:
            x_test = np.arange(split_idx, len(agg), dtype=float)
            y_test = test["actual"].to_numpy(dtype=float)
            y_pred_test = np.maximum(0.0, slope * x_test + intercept)
            errors = y_test - y_pred_test
            mae = float(np.mean(np.abs(errors)))
            rmse = float(math.sqrt(np.mean(errors ** 2)))
            non_zero = y_test != 0
            if np.any(non_zero):
                mape = float(np.mean(np.abs(errors[non_zero] / y_test[non_zero])) * 100.0)

        # Refit on full history for future horizon
        y_full = agg["actual"].to_numpy(dtype=float)
        x_full = np.arange(len(y_full), dtype=float)
        full_slope, full_intercept = np.polyfit(x_full, y_full, 1)
        resid_std = float(np.std(y_full - (full_slope * x_full + full_intercept))) if len(y_full) > 2 else 0.0

        step_days = 1 if freq == "D" else (7 if freq == "W" else 30)
        num_steps = max(1, math.ceil(horizon / step_days))
        last_date = agg["period"].iloc[-1]

        forecast_points: List[Dict[str, Any]] = []
        for i in range(1, num_steps + 1):
            future_x = len(y_full) - 1 + i
            pred = max(0.0, float(full_slope * future_x + full_intercept))
            margin = 1.96 * resid_std
            future_date = last_date + pd.Timedelta(days=i * step_days)
            forecast_points.append({
                "period": future_date.strftime("%Y-%m-%d"),
                "predicted": round(pred, 2),
                "lower": round(max(0.0, pred - margin), 2),
                "upper": round(pred + margin, 2),
            })

        return {
            "granularity": granularity,
            "horizon": horizon,
            "sufficient_data": True,
            "warnings": warnings,
            "historical": [
                {"period": r["period"].strftime("%Y-%m-%d"), "actual": round(float(r["actual"]), 2)}
                for _, r in agg.iterrows()
            ],
            "forecast": forecast_points,
            "evaluation": {
                "model_name": "Chronological Linear Trend Baseline",
                "train_size": int(len(train)),
                "test_size": int(len(test)),
                "mae": round(mae, 2),
                "rmse": round(rmse, 2),
                "mape": round(mape, 2),
            },
            "disclaimer": "Forecasts are statistical estimates, not guaranteed outcomes.",
        }
