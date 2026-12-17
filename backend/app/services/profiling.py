
import pandas as pd
from pathlib import Path
from fastapi import HTTPException



def load_dataset(file_path: str, file_format: str):
    path = Path(file_path)

    if not path.exists():
        raise HTTPException(404, "Dataset file not found")

    try:
        if file_format == "csv":
            try:
                return pd.read_csv(path, encoding="utf-8-sig")
            except UnicodeDecodeError:
                return pd.read_csv(path, encoding="cp1252")

        elif file_format == "xlsx":
            return pd.read_excel(path)

        elif file_format == "json":
            return pd.read_json(path)

        elif file_format == "parquet":
            return pd.read_parquet(path)

        elif file_format == "tsv":
            try:
                return pd.read_csv(
                    path,
                    sep="\t",
                    encoding="utf-8-sig"
                )
            except UnicodeDecodeError:
                return pd.read_csv(
                    path,
                    sep="\t",
                    encoding="cp1252"
                )

        else:
            raise HTTPException(
                400,
                f"Unsupported file format: {file_format}"
            )

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            400,
            f"Unable to read dataset: {str(error)}"
        )


def profile_dataset(file_path: str, file_format: str):

    df = load_dataset(file_path, file_format)

    columns = []

    for column in df.columns:

        series = df[column]

        columns.append({
            "column_name": str(column),
            "data_type": str(series.dtype),
            "missing_values": int(series.isna().sum()),
            "missing_percentage": round(
                float(series.isna().mean() * 100), 2
            ),
            "unique_values": int(series.nunique()),
            "sample_values": [
                str(value) for value in series.dropna().head(5).tolist()
            ],
            "minimum": (
                str(series.min())
                if pd.api.types.is_numeric_dtype(series)
                and not series.empty else None
            ),
            "maximum": (
                str(series.max())
                if pd.api.types.is_numeric_dtype(series)
                and not series.empty else None
            ),
            "average": (
                float(series.mean())
                if pd.api.types.is_numeric_dtype(series)
                and not series.empty else None
            )
        })

    total_cells = int(df.shape[0] * df.shape[1])
    missing_cells = int(df.isna().sum().sum())
    duplicate_rows = int(df.duplicated().sum())

    # A transparent, rule-based quality indicator. Outliers are deliberately
    # excluded: unusual values may be legitimate observations.
    completeness = 100.0 if total_cells == 0 else (1 - missing_cells / total_cells) * 100
    uniqueness = 100.0 if len(df) == 0 else (1 - duplicate_rows / len(df)) * 100

    string_cells = 0
    whitespace_cells = 0
    for column in df.select_dtypes(include=["object", "string"]).columns:
        values = df[column].dropna().astype(str)
        string_cells += int(len(values))
        whitespace_cells += int(values.map(lambda value: value != value.strip()).sum())
    formatting = 100.0 if string_cells == 0 else (1 - whitespace_cells / string_cells) * 100

    quality_score = round(
        completeness * 0.50 + uniqueness * 0.30 + formatting * 0.20
    )
    quality_issues = []
    if missing_cells:
        quality_issues.append({
            "type": "missing_values",
            "count": missing_cells,
            "message": f"{missing_cells:,} missing cells need review."
        })
    if duplicate_rows:
        quality_issues.append({
            "type": "duplicate_rows",
            "count": duplicate_rows,
            "message": f"{duplicate_rows:,} duplicate rows detected."
        })
    if whitespace_cells:
        quality_issues.append({
            "type": "whitespace",
            "count": whitespace_cells,
            "message": f"{whitespace_cells:,} text values contain leading or trailing whitespace."
        })

    return {
        "total_rows": int(df.shape[0]),
        "total_columns": int(df.shape[1]),
        "duplicate_rows": duplicate_rows,
        "memory_usage_bytes": int(
            df.memory_usage(deep=True).sum()
        ),
        "quality": {
            "score": quality_score,
            "label": "Rule-based data quality indicator",
            "dimensions": {
                "completeness": round(completeness),
                "uniqueness": round(uniqueness),
                "formatting": round(formatting),
            },
            "issues": quality_issues,
        },
        "columns": columns,
        "preview": df.head(5).fillna("").astype(str).to_dict(
            orient="records"
        )
    }
