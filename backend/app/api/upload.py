from fastapi import APIRouter, UploadFile, File

from app.services.ingestion import save_uploaded_dataset
from app.storage.dataset_registry import list_datasets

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
