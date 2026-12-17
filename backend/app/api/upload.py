from pathlib import Path

from fastapi import APIRouter, UploadFile, File, HTTPException

from app.services.ingestion import save_uploaded_dataset
from app.storage.dataset_registry import list_datasets, delete_dataset

router = APIRouter(
    prefix="/api/datasets",
    tags=["Dataset Management"]
)


@router.get("")
def get_datasets():
    """List datasets persisted in the Neon registry."""
    datasets = list_datasets()
    return {
        "total_datasets": len(datasets),
        "datasets": datasets,
    }


@router.post("/upload")
async def upload_dataset(file: UploadFile = File(...)):
    result = await save_uploaded_dataset(file)
    return result


@router.delete("/{dataset_id}")
def remove_dataset(dataset_id: str):
    """Permanently remove a dataset from Neon and delete its stored file."""
    metadata = delete_dataset(dataset_id)
    if metadata is None:
        raise HTTPException(status_code=404, detail="Dataset not found")

    base_dir = Path(__file__).resolve().parents[2]
    allowed_dirs = [
        (base_dir / "uploads").resolve(),
        (base_dir / "cleaned").resolve(),
    ]
    file_path = Path(metadata["file_path"]).resolve()

    # Only delete files stored inside the application's managed data folders.
    if any(file_path.is_relative_to(folder) for folder in allowed_dirs):
        file_path.unlink(missing_ok=True)

    return {
        "message": "Dataset deleted successfully",
        "dataset_id": dataset_id,
        "original_filename": metadata["original_filename"],
    }
