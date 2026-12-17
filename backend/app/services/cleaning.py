
import json
from pathlib import Path
from uuid import uuid4
from datetime import datetime, timezone

import pandas as pd

from app.services.profiling import load_dataset
from app.storage.database import get_connection
from app.storage.dataset_registry import register_dataset, delete_dataset
from app.services.domain_detection import (
    get_saved_domain,
    detect_domain,
    save_domain,
)


def initialize_cleaning_table():
    """Initialize the cleaning_runs table in PostgreSQL."""
    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS cleaning_runs (
                cleaned_id TEXT PRIMARY KEY,
                source_dataset_id TEXT NOT NULL,
                file_path TEXT NOT NULL,
                approved_proposals TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()



def get_cleaning_lineage(dataset_id):
    """Return cleaning runs where this dataset is either the source or output."""
    connection = get_connection()
    cursor = connection.cursor()
    try:
        cursor.execute("""
            SELECT cleaned_id, source_dataset_id, file_path,
                   approved_proposals, created_at
            FROM cleaning_runs
            WHERE source_dataset_id = %s OR cleaned_id = %s
            ORDER BY created_at DESC
        """, (dataset_id, dataset_id))
        rows = cursor.fetchall()
        return [
            {
                "cleaned_id": row[0],
                "source_dataset_id": row[1],
                "file_path": row[2],
                "approved_operations": json.loads(row[3] or "[]"),
                "created_at": row[4],
            }
            for row in rows
        ]
    finally:
        cursor.close()
        connection.close()


def generate_cleaning_proposals(file_path, file_format):
    df = load_dataset(file_path, file_format)
    proposals = []

    # 1. Detect missing values
    for column in df.columns:
        missing = int(df[column].isna().sum())

        if missing == 0:
            continue

        if pd.api.types.is_numeric_dtype(df[column]):
            strategy = "median"
        else:
            strategy = "mode"

        if strategy == "mode" and df[column].dropna().empty:
            continue

        proposals.append({
            "proposal_id": f"fill_missing:{column}",
            "issue": "missing_values",
            "column": str(column),
            "affected_rows": missing,
            "suggested_action": f"Fill missing values using {strategy}",
            "strategy": strategy
        })

    # 2. Detect duplicate rows
    duplicates = int(df.duplicated().sum())

    if duplicates:
        proposals.append({
            "proposal_id": "remove_duplicates",
            "issue": "duplicate_rows",
            "column": None,
            "affected_rows": duplicates,
            "suggested_action": "Remove duplicate rows",
            "strategy": "drop_duplicates"
        })

    # 3. Detect extra whitespace
    for column in df.select_dtypes(
        include=["object", "string"]
    ).columns:
        values = df[column].dropna().astype(str)

        affected = int(
            values.map(lambda value: value != value.strip()).sum()
        )

        if affected:
            proposals.append({
                "proposal_id": f"trim_whitespace:{column}",
                "issue": "extra_whitespace",
                "column": str(column),
                "affected_rows": affected,
                "suggested_action": "Remove leading and trailing whitespace",
                "strategy": "strip"
            })

    return {
        "total_rows": len(df),
        "total_columns": len(df.columns),
        "total_proposals": len(proposals),
        "proposals": proposals
    }


def apply_cleaning(dataset_id, file_path, file_format, approved_ids, original_filename=None):
    df = load_dataset(file_path, file_format).copy()

    available = generate_cleaning_proposals(
        file_path,
        file_format
    )

    proposal_map = {
        item["proposal_id"]: item
        for item in available["proposals"]
    }

    # Validate approved proposal IDs
    invalid_ids = [
        proposal_id
        for proposal_id in approved_ids
        if proposal_id not in proposal_map
    ]

    if invalid_ids:
        raise ValueError(
            f"Invalid or outdated proposal IDs: {invalid_ids}"
        )

    changes = []

    # Apply approved cleaning operations
    for proposal_id in approved_ids:
        proposal = proposal_map[proposal_id]
        column = proposal["column"]
        strategy = proposal["strategy"]

        if strategy == "median":
            value = df[column].median()
            df[column] = df[column].fillna(value)

        elif strategy == "mode":
            modes = df[column].mode(dropna=True)

            if not modes.empty:
                value = modes.iloc[0]
                df[column] = df[column].fillna(value)
            else:
                continue

        elif strategy == "drop_duplicates":
            before = len(df)
            df = df.drop_duplicates()
            value = before - len(df)

        elif strategy == "strip":
            df[column] = df[column].map(
                lambda item: item.strip()
                if isinstance(item, str) else item
            )
            value = "whitespace removed"

        changes.append({
            "proposal_id": proposal_id,
            "issue": proposal["issue"],
            "column": column,
            "action": proposal["suggested_action"],
            "result": str(value)
        })

    # Save cleaned file separately
    base_dir = Path(__file__).resolve().parents[2]
    output_dir = base_dir / "cleaned"
    output_dir.mkdir(parents=True, exist_ok=True)

    cleaned_id = f"clean_{uuid4().hex[:12]}"
    output_path = output_dir / f"{cleaned_id}.{file_format}"

    if file_format == "csv":
        df.to_csv(output_path, index=False)

    elif file_format == "tsv":
        df.to_csv(output_path, sep="\t", index=False)

    elif file_format == "xlsx":
        df.to_excel(output_path, index=False)

    elif file_format == "json":
        df.to_json(output_path, orient="records", indent=2)

    elif file_format == "parquet":
        df.to_parquet(output_path, index=False)

    else:
        raise ValueError("Unsupported file format")

    # Register the cleaned output as a first-class dataset so profiling,
    # preview, domain detection, and analytics operate on the cleaned data.
    cleaned_metadata = {
        "dataset_id": cleaned_id,
        "original_filename": f"cleaned_{Path(original_filename or file_path).name}",
        "stored_filename": output_path.name,
        "file_format": file_format,
        "file_size": output_path.stat().st_size,
        "file_path": str(output_path),
        "uploaded_at": datetime.now(timezone.utc).isoformat(),
    }

    # Preserve the source domain on every cleaned version. If the source has
    # no saved domain yet, attempt detection against the source dataset first.
    # This keeps the analyst domain aligned across multi-step cleaning lineage.
    source_domain = get_saved_domain(dataset_id)
    if source_domain is None:
        # Reuse the dataframe already loaded for cleaning. This avoids a
        # second file read and keeps domain inheritance independent of the
        # domain service's file-loading implementation.
        detected = detect_domain(df.columns)
        if detected["suggested_domain"] != "unknown":
            save_domain(dataset_id, detected["suggested_domain"], "automatic")
            source_domain = get_saved_domain(dataset_id)

    # Register the cleaned dataset and its lineage as one logical operation.
    # These writes use separate connections, so compensate explicitly if the
    # cleaning-history insert fails after the dataset registry insert commits.
    registered = False
    try:
        register_dataset(cleaned_metadata)
        registered = True

        if source_domain is not None:
            save_domain(cleaned_id, source_domain["domain"], "inherited")

        connection = get_connection()
        cursor = connection.cursor()
        try:
            cursor.execute("""
                INSERT INTO cleaning_runs (
                    cleaned_id,
                    source_dataset_id,
                    file_path,
                    approved_proposals
                )
                VALUES (%s, %s, %s, %s)
            """, (
                cleaned_id,
                dataset_id,
                str(output_path),
                json.dumps(changes)
            ))
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            cursor.close()
            connection.close()

    except Exception:
        # Best-effort compensation: never leave a partially registered
        # cleaned dataset or generated file after a failed cleaning run.
        if registered:
            try:
                delete_dataset(cleaned_id)
            except Exception:
                pass
        output_path.unlink(missing_ok=True)
        raise

    return {
        "cleaned_id": cleaned_id,
        "source_dataset_id": dataset_id,
        "dataset": cleaned_metadata,
        "cleaned_file": output_path.name,
        "file_format": file_format,
        "original_rows": len(load_dataset(file_path, file_format)),
        "cleaned_rows": len(df),
        "approved_operations": changes,
        "message": "Cleaned dataset registered successfully. Original file preserved."
    }
