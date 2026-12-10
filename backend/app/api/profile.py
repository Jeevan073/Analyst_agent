
from fastapi import APIRouter, HTTPException

from app.storage.dataset_registry import get_dataset
from app.services.profiling import profile_dataset

router = APIRouter(
    prefix="/api/datasets",
    tags=["Dataset Profiling"]
)


@router.get("/{dataset_id}/profile")
def get_dataset_profile(dataset_id: str):

    dataset = get_dataset(dataset_id)

    if dataset is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    profile = profile_dataset(
        dataset["file_path"],
        dataset["file_format"]
    )

    return {
        "dataset_id": dataset_id,
        "filename": dataset["original_filename"],
        "file_format": dataset["file_format"],
        "profile": profile
    }
