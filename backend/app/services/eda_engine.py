"""Exploratory data analysis calculations.

Returns bounded, factual statistics and chart-ready aggregates without
mutating the source dataset.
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


def _detect_date_columns(df):
    """Detect real date columns across common day-first, month-first and mixed formats."""
    detected = {}
    for column in df.columns:
        series = df[column]
        if pd.api.types.is_datetime64_any_dtype(series):
            parsed = pd.to_datetime(series, errors="coerce")
        elif pd.api.types.is_object_dtype(series) or pd.api.types.is_string_dtype(series):
            non_null = series.dropna()
            if non_null.empty:
                continue
            name_hint = any(
                token in str(column).lower()
                for token in ("date", "time", "timestamp", "datetime")
            )
            # Do not spend time parsing high-cardinality free text unless its
            # column name explicitly indicates a date/time field.
            if not name_hint and non_null.nunique() > 500:
                continue

            candidates = []
            # format='mixed' handles columns containing more than one valid
            # date representation; dayfirst supports common DD/MM/YYYY data.
            for kwargs in (
                {"format": "mixed", "dayfirst": True},
                {"dayfirst": True},
                {"dayfirst": False},
            ):
                try:
                    candidate = pd.to_datetime(series, errors="coerce", **kwargs)
                    candidates.append(candidate)
                except (ValueError, TypeError, OverflowError):
                    continue

            if not candidates:
                continue
            parsed = max(candidates, key=lambda values: int(values.notna().sum()))
            valid_ratio = float(parsed.notna().sum()) / max(int(series.notna().sum()), 1)
            if valid_ratio < 0.8:
                continue
        else:
            continue

        valid = parsed.dropna()
        if len(valid) >= 2 and valid.nunique() >= 2:
            detected[str(column)] = parsed
    return detected

def _detect_identifier_columns(df):
    """Identify explicit record/key columns so they are not treated as measures."""
    import re

    identifiers = []
    for column in df.columns:
        normalized = re.sub(r"[^a-z0-9]+", "_", str(column).strip().lower()).strip("_")
        tokens = normalized.split("_") if normalized else []
        name_hint = (
            normalized in {"id", "uuid", "guid", "identifier"}
            or any(token in {"id", "uuid", "guid", "identifier"} for token in tokens)
            or normalized.endswith(("_key", "_number", "_no"))
        )
        if not name_hint:
            continue

        non_null = df[column].dropna()
        if non_null.empty:
            identifiers.append(str(column))
            continue

        # A key should be mostly unique. Keep low-cardinality fields such as
        # status_id in the analytical dimensions rather than discarding them.
        uniqueness = non_null.nunique(dropna=True) / len(non_null)
        if uniqueness >= 0.8 or normalized in {"id", "uuid", "guid", "identifier"}:
            identifiers.append(str(column))
    return identifiers


def analyze_dataset(file_path: str, file_format: str, bins: int = 20):
    df = load_dataset(file_path, file_format)
    if df.empty:
        raise ValueError("Cannot run EDA on an empty dataset")

    identifier_columns = _detect_identifier_columns(df)
    analysis_df = df.drop(columns=identifier_columns, errors="ignore")
    numeric = analysis_df.select_dtypes(include="number")
    categorical = analysis_df.select_dtypes(include=["object", "string", "category", "bool"])
    date_columns = _detect_date_columns(df)

    numeric_summary = []
    distributions = {}
    outliers = []

    for column in numeric.columns:
        series = pd.to_numeric(numeric[column], errors="coerce").dropna()
        if series.empty:
            continue
        q1, median, q3 = series.quantile(0.25), series.median(), series.quantile(0.75)
        iqr = q3 - q1
        lower, upper = q1 - 1.5 * iqr, q3 + 1.5 * iqr
        outlier_count = int(((series < lower) | (series > upper)).sum())
        numeric_summary.append({
            "column": str(column), "count": int(series.count()),
            "missing": int(df[column].isna().sum()),
            "mean": _json_number(series.mean()), "median": _json_number(median),
            "std": _json_number(series.std()), "min": _json_number(series.min()),
            "q1": _json_number(q1), "q3": _json_number(q3),
            "max": _json_number(series.max()), "skewness": _json_number(series.skew()),
        })
        counts, edges = np.histogram(series.to_numpy(dtype=float), bins=min(max(bins, 5), 50))
        distributions[str(column)] = {"type": "histogram", "bins": [
            {"from": _json_number(edges[i]), "to": _json_number(edges[i + 1]), "count": int(counts[i])}
            for i in range(len(counts))
        ]}
        outliers.append({
            "column": str(column), "method": "IQR",
            "lower_bound": _json_number(lower), "upper_bound": _json_number(upper),
            "outlier_count": outlier_count,
            "outlier_percentage": round(outlier_count / len(series) * 100, 2),
        })

    categorical_summary = []
    for column in categorical.columns:
        series = df[column]
        counts = series.astype("string").fillna("(missing)").value_counts(dropna=False).head(20)
        categorical_summary.append({
            "column": str(column), "count": int(series.count()),
            "missing": int(series.isna().sum()), "unique": int(series.nunique(dropna=True)),
            "top_values": [{"value": str(value), "count": int(count)} for value, count in counts.items()],
        })

    correlations = []
    if len(numeric.columns) >= 2:
        matrix = numeric.corr(method="pearson")
        for left_index, left in enumerate(matrix.columns):
            for right in matrix.columns[left_index + 1:]:
                value = _json_number(matrix.loc[left, right])
                if value is not None:
                    correlations.append({"column_x": str(left), "column_y": str(right), "correlation": value})
        correlations.sort(key=lambda item: abs(item["correlation"]), reverse=True)

    numeric_columns = [str(column) for column in numeric.columns]
    numeric_sample = []
    if numeric_columns:
        sample = df[numeric.columns].head(1000)
        numeric_sample = [
            {str(column): _json_number(value) for column, value in row.items()}
            for row in sample.to_dict(orient="records")
        ]

    # Date + numeric series, aggregated to a readable interval based on date span.
    date_numeric_series = []
    for date_name, parsed in date_columns.items():
        valid_dates = parsed.dropna()
        span_days = (valid_dates.max() - valid_dates.min()).days
        freq = "D" if span_days <= 90 else ("W" if span_days <= 730 else "MS")
        interval = {"D": "day", "W": "week", "MS": "month"}[freq]
        for value_column in numeric.columns:
            values = pd.to_numeric(df[value_column], errors="coerce")
            frame = pd.DataFrame({"period": parsed, "value": values}).dropna()
            if frame.empty:
                continue
            if freq == "MS":
                frame["period"] = frame["period"].dt.to_period("M").dt.to_timestamp()
            elif freq == "W":
                frame["period"] = frame["period"].dt.to_period("W").dt.start_time
            else:
                frame["period"] = frame["period"].dt.floor("D")
            grouped = frame.groupby("period", sort=True)["value"].agg(["sum", "mean", "median", "min", "max", "count"]).reset_index()
            date_numeric_series.append({
                "date_column": date_name, "value_column": str(value_column), "interval": interval,
                "points": [{
                    "period": row["period"].isoformat(),
                    "sum": _json_number(row["sum"]), "mean": _json_number(row["mean"]),
                    "median": _json_number(row["median"]), "min": _json_number(row["min"]),
                    "max": _json_number(row["max"]), "count": int(row["count"]),
                } for _, row in grouped.iterrows()],
            })

    # Category + numeric aggregates, limited to the 12 most frequent categories.
    grouped_comparisons = []
    for category_column in categorical.columns:
        category_values = df[category_column].astype("string").fillna("(missing)")
        top_categories = category_values.value_counts().head(12).index
        for value_column in numeric.columns:
            frame = pd.DataFrame({
                "category": category_values,
                "value": pd.to_numeric(df[value_column], errors="coerce"),
            }).dropna(subset=["value"])
            frame = frame[frame["category"].isin(top_categories)]
            if frame.empty:
                continue
            grouped = frame.groupby("category", sort=False)["value"]
            stats = grouped.agg(["sum", "mean", "median", "min", "max", "count"])
            quantiles = grouped.quantile([0.25, 0.5, 0.75]).unstack()
            grouped_comparisons.append({
                "category_column": str(category_column), "value_column": str(value_column),
                "groups": [{
                    "category": str(label), "sum": _json_number(row["sum"]),
                    "mean": _json_number(row["mean"]), "median": _json_number(row["median"]),
                    "min": _json_number(row["min"]), "max": _json_number(row["max"]), "count": int(row["count"]),
                    "box": [
                        _json_number(frame.loc[frame["category"] == label, "value"].min()),
                        _json_number(quantiles.loc[label, 0.25]),
                        _json_number(quantiles.loc[label, 0.5]),
                        _json_number(quantiles.loc[label, 0.75]),
                        _json_number(frame.loc[frame["category"] == label, "value"].max()),
                    ],
                } for label, row in stats.iterrows()],
            })

    return {
        "numeric_sample": numeric_sample,
        "identifier_columns": identifier_columns,
        "identifier_column_count": len(identifier_columns),
        "date_columns": list(date_columns.keys()),
        "date_numeric_series": date_numeric_series,
        "grouped_comparisons": grouped_comparisons,
        "row_count": int(df.shape[0]), "column_count": int(df.shape[1]),
        "numeric_column_count": int(len(numeric.columns)),
        "categorical_column_count": int(len(categorical.columns)),
        "missing_cell_count": int(df.isna().sum().sum()),
        "duplicate_row_count": int(df.duplicated().sum()),
        "numeric_summary": numeric_summary, "categorical_summary": categorical_summary,
        "distributions": distributions, "outlier_summary": outliers,
        "correlations": correlations[:100],
    }
