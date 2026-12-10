
from pathlib import Path
from uuid import uuid4
from datetime import datetime, timezone

from fastapi import UploadFile, HTTPException

from app.storage.dataset_registry import register_dataset

BASE_DIR = Path(__file__).resolve().parents[2]
UPLOAD_DIR = BASE_DIR / "uploads"

ALLOWED_FORMATS = {
    ".csv",
    ".xlsx",
    ".json",
    ".parquet",
    ".tsv"
}

MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB


async def save_uploaded_dataset(file: UploadFile):
    if not file.filename:
        raise HTTPException(400, "Filename is required")

    extension = Path(file.filename).suffix.lower()

    if extension not in ALLOWED_FORMATS:
        raise HTTPException(
            status_code=415,
            detail="Unsupported file format. Allowed: CSV, XLSX, JSON, PARQUET, TSV"
        )

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    dataset_id = f"ds_{uuid4().hex}"
    stored_filename = f"{dataset_id}{extension}"
    destination = UPLOAD_DIR / stored_filename

    total_size = 0

    try:
        with destination.open("wb") as output:
            while True:
                chunk = await file.read(1024 * 1024)

                if not chunk:
                    break

                total_size += len(chunk)

                if total_size > MAX_FILE_SIZE:
                    raise HTTPException(
                        status_code=413,
                        detail="File exceeds the 50 MB upload limit"
                    )

                output.write(chunk)

        if total_size == 0:
            raise HTTPException(400, "Uploaded file is empty")

        metadata = {
            "dataset_id": dataset_id,
            "original_filename": file.filename,
            "stored_filename": stored_filename,
            "file_format": extension.lstrip("."),
            "file_size": total_size,
            "file_path": str(destination),
            "uploaded_at": datetime.now(timezone.utc).isoformat()
        }

        register_dataset(metadata)

        return {
            "message": "Dataset uploaded successfully",
            "dataset": metadata
        }

    except Exception:
        destination.unlink(missing_ok=True)
        raise

    finally:
        await file.close()
