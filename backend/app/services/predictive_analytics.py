import numpy as np
import pandas as pd

def predict_metric(df, date_column, target_column, horizon=3):
    warnings = []

    if date_column not in df.columns:
        return {"status": "error", "message": f"Date column '{date_column}' not found in dataset.", "warnings": warnings}

    if target_column not in df.columns:
        return {"status": "error", "message": f"Target column '{target_column}' not found in dataset.", "warnings": warnings}

    if horizon < 1 or horizon > 12:
        return {"status": "error", "message": "Horizon must be between 1 and 12.", "warnings": warnings}

    data = df[[date_column, target_column]].copy()
    data[date_column] = pd.to_datetime(data[date_column], errors="coerce")
    data[target_column] = pd.to_numeric(data[target_column], errors="coerce")

    invalid_rows = int(data.isna().any(axis=1).sum())
    if invalid_rows > 0:
        warnings.append(f"{invalid_rows} invalid rows were removed before forecasting.")

    data = data.dropna()

    if len(data) < 6:
        return {"status": "error", "message": "Not enough historical data for a reliable forecast. At least 6 periods are needed.", "warnings": warnings}

    monthly = data.groupby(data[date_column].dt.to_period("M"))[target_column].sum().sort_index()

    full_range = pd.period_range(monthly.index.min(), monthly.index.max(), freq="M")
    missing_periods = len(full_range) - len(monthly)
    if missing_periods > 0:
        warnings.append(f"{missing_periods} missing months were filled using interpolation.")
        monthly = monthly.reindex(full_range).interpolate().ffill().bfill()

    if len(monthly) < 6:
        return {"status": "error", "message": "Not enough monthly history for a reliable forecast. At least 6 months are needed.", "warnings": warnings}

    values = monthly.values.astype(float)
    x = np.arange(len(values))
    slope, intercept = np.polyfit(x, values, 1)
    fitted = intercept + slope * x
    residuals = values - fitted
    residual_std = float(np.std(residuals)) if len(residuals) > 1 else 0.0

    evaluation = None
    if len(values) >= 9:
        test_size = 3
        train_values = values[:-test_size]
        test_values = values[-test_size:]
        train_x = np.arange(len(train_values))
        test_slope, test_intercept = np.polyfit(train_x, train_values, 1)
        test_x = np.arange(len(train_values), len(values))
        test_predictions = np.maximum(test_intercept + test_slope * test_x, 0)
        errors = test_values - test_predictions
        evaluation = {
            "method": "holdout_last_3_months",
            "mae": round(float(np.mean(np.abs(errors))), 2),
            "rmse": round(float(np.sqrt(np.mean(errors ** 2))), 2),
        }
    else:
        warnings.append("Evaluation skipped because at least 9 months are needed for holdout testing.")

    future_x = np.arange(len(values), len(values) + horizon)
    predictions = np.maximum(intercept + slope * future_x, 0)

    last_period = monthly.index[-1]
    forecast = []
    for i, value in enumerate(predictions, start=1):
        margin = 1.96 * residual_std * np.sqrt(i)
        forecast.append({
            "period": str(last_period + i),
            "predicted_value": round(float(value), 2),
            "lower_bound": round(float(max(value - margin, 0)), 2),
            "upper_bound": round(float(value + margin), 2),
        })

    average_value = float(np.mean(values)) if np.mean(values) != 0 else 1.0
    monthly_growth_percent = round(float(slope / average_value * 100), 2)

    if slope > 0:
        trend = "increasing"
    elif slope < 0:
        trend = "decreasing"
    else:
        trend = "stable"

    explanation = (
        f"{target_column} shows a {trend} trend over {len(values)} months. "
        f"The estimated change is {round(float(slope), 2)} per month "
        f"({monthly_growth_percent}% of the monthly average). "
        f"Forecast values include a confidence range because future results are not guaranteed."
    )

    return {
        "status": "success",
        "target_metric": target_column,
        "time_column": date_column,
        "horizon": horizon,
        "historical_periods": int(len(values)),
        "trend": trend,
        "monthly_change": round(float(slope), 2),
        "monthly_growth_percent": monthly_growth_percent,
        "forecast": forecast,
        "evaluation": evaluation,
        "explanation": explanation,
        "assumptions": ["Data is aggregated monthly.", "Past trend continues into the forecast period."],
        "warnings": warnings,
    }