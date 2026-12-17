"""Exploratory data analysis calculations.

This service returns factual, bounded statistics and chart-ready series. It does
not mutate source datasets or make clinical/business recommendations.
"""
import math

import numpy as np
import pandas as pd

from app.services.profiling import load_dataset


def _json_number(value):
    if value is None or pd.isna(value):
        return None
    number = float(value)
    return number if math.isfinite(number) else None


def analyze_dataset(file_path: str, file_format: str, bins: int = 20):
    df = load_dataset(file_path, file_format)
    if df.empty:
        raise ValueError("Cannot run EDA on an empty dataset")

    numeric = df.select_dtypes(include="number")
    categorical = df.select_dtypes(include=["object", "string", "category", "bool"])

    numeric_summary = []
    distributions = {}
    outliers = []

    for column in numeric.columns:
        series = pd.to_numeric(numeric[column], errors="coerce").dropna()
        if series.empty:
            continue

        q1 = series.quantile(0.25)
        median = series.median()
        q3 = series.quantile(0.75)
        iqr = q3 - q1
        lower = q1 - 1.5 * iqr
        upper = q3 + 1.5 * iqr
        outlier_count = int(((series < lower) | (series > upper)).sum())

        numeric_summary.append({
            "column": str(column),
            "count": int(series.count()),
            "missing": int(df[column].isna().sum()),
            "mean": _json_number(series.mean()),
            "median": _json_number(median),
            "std": _json_number(series.std()),
            "min": _json_number(series.min()),
            "q1": _json_number(q1),
            "q3": _json_number(q3),
            "max": _json_number(series.max()),
            "skewness": _json_number(series.skew()),
        })

        counts, edges = np.histogram(series.to_numpy(dtype=float), bins=min(max(bins, 5), 50))
        distributions[str(column)] = {
            "type": "histogram",
            "bins": [
                {
                    "from": _json_number(edges[index]),
                    "to": _json_number(edges[index + 1]),
                    "count": int(counts[index]),
                }
                for index in range(len(counts))
            ],
        }
        outliers.append({
            "column": str(column),
            "method": "IQR",
            "lower_bound": _json_number(lower),
            "upper_bound": _json_number(upper),
            "outlier_count": outlier_count,
            "outlier_percentage": round(outlier_count / len(series) * 100, 2),
        })

    categorical_summary = []
    for column in categorical.columns:
        series = df[column]
        counts = series.astype("string").fillna("(missing)").value_counts(dropna=False).head(20)
        categorical_summary.append({
            "column": str(column),
            "count": int(series.count()),
            "missing": int(series.isna().sum()),
            "unique": int(series.nunique(dropna=True)),
            "top_values": [
                {"value": str(value), "count": int(count)}
                for value, count in counts.items()
            ],
        })

    correlations = []
    if len(numeric.columns) >= 2:
        matrix = numeric.corr(method="pearson")
        for left_index, left in enumerate(matrix.columns):
            for right in matrix.columns[left_index + 1:]:
                value = _json_number(matrix.loc[left, right])
                if value is not None:
                    correlations.append({
                        "column_x": str(left),
                        "column_y": str(right),
                        "correlation": value,
                    })
        correlations.sort(key=lambda item: abs(item["correlation"]), reverse=True)

    # Bounded, deterministic sample for interactive relationship charts.
    numeric_columns = [str(column) for column in numeric.columns]
    numeric_sample = []
    if numeric_columns:
        sample = df[numeric.columns].head(1000)
        numeric_sample = [
            {
                str(column): _json_number(value)
                for column, value in row.items()
            }
            for row in sample.to_dict(orient="records")
        ]

    return {
        "numeric_sample": numeric_sample,
        "row_count": int(df.shape[0]),
        "column_count": int(df.shape[1]),
        "numeric_column_count": int(len(numeric.columns)),
        "categorical_column_count": int(len(categorical.columns)),
        "missing_cell_count": int(df.isna().sum().sum()),
        "duplicate_row_count": int(df.duplicated().sum()),
        "numeric_summary": numeric_summary,
        "categorical_summary": categorical_summary,
        "distributions": distributions,
        "outlier_summary": outliers,
        "correlations": correlations[:100],
    }
