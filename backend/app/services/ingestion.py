from pathlib import Path
from uuid import uuid4
from datetime import datetime, timezone
import os

import pandas as pd
from fastapi import UploadFile, HTTPException

from app.storage.dataset_registry import register_dataset

BASE_DIR = Path(__file__).resolve().parents[2]
UPLOAD_DIR = BASE_DIR / "uploads"

ALLOWED_FORMATS = {
    ".csv",
    ".xlsx",
    ".json",
    ".parquet",
    ".tsv",
}

MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB
CHUNK_SIZE = 1024 * 1024


def _validate_dataset_file(file_path: Path, extension: str) -> None:
    """Parse the uploaded file before registering it as a usable dataset.

    Read only a small sample for row-based formats where possible. Parquet
    metadata/schema validation currently uses pandas' reader because the
    existing analytics pipeline also relies on pandas.
    """
    try:
        if extension == ".csv":
            dataframe = pd.read_csv(file_path, encoding="utf-8-sig", nrows=5)
        elif extension == ".tsv":
            dataframe = pd.read_csv(
                file_path, sep="\\t", encoding="utf-8-sig", nrows=5
            )
        elif extension == ".xlsx":
            dataframe = pd.read_excel(file_path, nrows=5)
        elif extension == ".json":
            dataframe = pd.read_json(file_path)
        elif extension == ".parquet":
            dataframe = pd.read_parquet(file_path)
        else:
            raise HTTPException(status_code=415, detail="Unsupported file format")

        if len(dataframe.columns) == 0:
            raise HTTPException(
                status_code=400,
                detail="The uploaded file does not contain any columns",
            )

    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Invalid or corrupted {extension.lstrip('.').upper()} file. "
                "Please upload a valid dataset in the selected format."
            ),
        ) from error


async def save_uploaded_dataset(file: UploadFile):
    if not file.filename or not file.filename.strip():
        raise HTTPException(status_code=400, detail="Filename is required")

    extension = Path(file.filename).suffix.lower()
    if extension not in ALLOWED_FORMATS:
        raise HTTPException(
            status_code=415,
            detail="Unsupported file format. Allowed: CSV, XLSX, JSON, PARQUET, TSV",
        )

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    dataset_id = f"ds_{uuid4().hex}"
    stored_filename = f"{dataset_id}{extension}"
    destination = UPLOAD_DIR / stored_filename
    temporary_path = UPLOAD_DIR / f".{dataset_id}.part{extension}"
    total_size = 0

    try:
        with temporary_path.open("wb") as output:
            while True:
                chunk = await file.read(CHUNK_SIZE)
                if not chunk:
                    break

                total_size += len(chunk)
                if total_size > MAX_FILE_SIZE:
                    raise HTTPException(
                        status_code=413,
                        detail="File exceeds the 50 MB upload limit",
                    )

                output.write(chunk)

        if total_size == 0:
            raise HTTPException(status_code=400, detail="Uploaded file is empty")

        # Do not register files that cannot be parsed by the dataset pipeline.
        _validate_dataset_file(temporary_path, extension)

        metadata = {
            "dataset_id": dataset_id,
            "original_filename": Path(file.filename).name,
            "stored_filename": stored_filename,
            "file_format": extension.lstrip("."),
            "file_size": total_size,
            "file_path": str(destination),
            "uploaded_at": datetime.now(timezone.utc).isoformat(),
        }

        # Publish the file only after validation succeeds.
        os.replace(temporary_path, destination)
        register_dataset(metadata)

        return {
            "message": "Dataset uploaded successfully",
            "dataset": metadata,
        }

    except Exception:
        temporary_path.unlink(missing_ok=True)
        destination.unlink(missing_ok=True)
        raise

    finally:
        await file.close()
