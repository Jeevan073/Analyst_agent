
from fastapi import APIRouter, UploadFile, File

from app.services.ingestion import save_uploaded_dataset

router = APIRouter(
    prefix="/api/datasets",
    tags=["Dataset Management"]
)


@router.post("/upload")
async def upload_dataset(file: UploadFile = File(...)):
    result = await save_uploaded_dataset(file)
    return result
