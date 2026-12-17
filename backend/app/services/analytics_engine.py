
import pandas as pd

from app.services.profiling import load_dataset


ALLOWED_OPERATIONS = {
    "count",
    "count_rows",
    "sum",
    "mean",
    "median",
    "min",
    "max",
    "distinct_count"
}

ALLOWED_FILTERS = {
    "eq", "neq", "gt", "gte", "lt", "lte", "contains", "in"
}


def execute_analytics(
    file_path,
    file_format,
    operation,
    column=None,
    group_by=None,
    filters=None,
    sort_by=None,
    ascending=True,
    limit=100,
    date_granularity=None
):
    if operation not in ALLOWED_OPERATIONS:
        raise ValueError("Unsupported analytics operation")

    df = load_dataset(file_path, file_format).copy()

    if df.empty:
        raise ValueError("Dataset is empty")

    # Validate original dataset columns
    for name in [column, group_by]:
        if name is not None and name not in df.columns:
            raise ValueError(f"Column not found: {name}")

    # Apply filters
    for condition in filters or []:
        filter_column = condition["column"]
        operator = condition["operator"]
        value = condition["value"]

        if filter_column not in df.columns:
            raise ValueError(
                f"Filter column not found: {filter_column}"
            )

        if operator not in ALLOWED_FILTERS:
            raise ValueError(f"Unsupported filter: {operator}")

        series = df[filter_column]

        if operator == "eq":
            mask = series == value
        elif operator == "neq":
            mask = series != value
        elif operator == "gt":
            mask = series > value
        elif operator == "gte":
            mask = series >= value
        elif operator == "lt":
            mask = series < value
        elif operator == "lte":
            mask = series <= value
        elif operator == "contains":
            mask = series.astype("string").str.contains(
                str(value),
                case=False,
                na=False,
                regex=False
            )
        elif operator == "in":
            if not isinstance(value, list):
                raise ValueError(
                    "'in' filter requires a list value"
                )
            mask = series.isin(value)

        df = df.loc[mask]

    filtered_rows = len(df)

    # Optional time-bucket grouping. Keep the public group label equal to
    # the original date column so existing clients remain compatible.
    group_column = group_by
    if date_granularity is not None:
        allowed_granularities = {"day", "week", "month", "quarter", "year"}
        if date_granularity not in allowed_granularities:
            raise ValueError("Unsupported date granularity")
        if group_by is None:
            raise ValueError("date_granularity requires group_by")
        parsed_dates = pd.to_datetime(df[group_by], errors="coerce")
        if parsed_dates.notna().sum() == 0:
            raise ValueError(f"Column '{group_by}' does not contain valid dates")
        bucket_column = "__analytics_date_bucket__"
        if date_granularity == "day":
            buckets = parsed_dates.dt.strftime("%Y-%m-%d")
        else:
            period_code = {"week": "W-SUN", "month": "M", "quarter": "Q", "year": "Y"}[date_granularity]
            buckets = parsed_dates.dt.to_period(period_code).astype("string")
        df[bucket_column] = buckets.fillna("Unknown")
        group_column = bucket_column

    # Group-by aggregation
    if group_by is not None:

        if operation == "count_rows":
            result = (
                df.groupby(group_column, dropna=False)
                .size()
                .reset_index(name="result")
            )

        else:
            if column is None:
                raise ValueError(
                    "A column is required for this operation"
                )

            if operation == "count":
                result = (
                    df.groupby(group_column, dropna=False)[column]
                    .count()
                    .reset_index(name="result")
                )

            elif operation == "distinct_count":
                result = (
                    df.groupby(group_column, dropna=False)[column]
                    .nunique()
                    .reset_index(name="result")
                )

            else:
                if not pd.api.types.is_numeric_dtype(df[column]):
                    raise ValueError(
                        f"Operation '{operation}' requires a numeric column"
                    )

                result = (
                    df.groupby(group_column, dropna=False)[column]
                    .agg(operation)
                    .reset_index(name="result")
                )

        # Restore the original group column name for API compatibility.
        if date_granularity is not None:
            result = result.rename(columns={group_column: group_by})

        # Validate sorting against grouped result columns.
        if sort_by is not None:
            if sort_by not in result.columns:
                raise ValueError(
                    "sort_by must be a group column or 'result'"
                )
            result = result.sort_values(by=sort_by, ascending=ascending)

        # Time buckets are chronological unless result ranking was requested.
        if date_granularity is not None and sort_by is None:
            result = result.sort_values(by=group_by, ascending=True)

        result = result.head(limit)

        records = result.astype(object).where(
            pd.notna(result), None
        ).to_dict(orient="records")

        return {
            "operation": operation,
            "group_by": group_by,
            "column": column,
            "filtered_rows": filtered_rows,
            "result_count": len(records),
            "results": records
        }

    # Single-column or row-level aggregation
    if operation == "count_rows":
        value = len(df)

    else:
        if column is None:
            raise ValueError(
                "A column is required for this operation"
            )

        if operation == "count":
            value = int(df[column].count())

        elif operation == "distinct_count":
            value = int(df[column].nunique())

        else:
            if not pd.api.types.is_numeric_dtype(df[column]):
                raise ValueError(
                    f"Operation '{operation}' requires a numeric column"
                )

            if df[column].dropna().empty:
                value = None
            else:
                value = getattr(df[column], operation)()

                if pd.isna(value):
                    value = None
                elif hasattr(value, "item"):
                    value = value.item()

    return {
        "operation": operation,
        "column": column,
        "filtered_rows": filtered_rows,
        "result": value
    }
