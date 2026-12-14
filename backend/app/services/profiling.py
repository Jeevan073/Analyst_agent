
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
            )
        })

    return {
        "total_rows": int(df.shape[0]),
        "total_columns": int(df.shape[1]),
        "duplicate_rows": int(df.duplicated().sum()),
        "memory_usage_bytes": int(
            df.memory_usage(deep=True).sum()
        ),
        "columns": columns,
        "preview": df.head(5).fillna("").astype(str).to_dict(
            orient="records"
        )
    }
