from fastapi import APIRouter, HTTPException, Query

from app.storage.dataset_registry import get_dataset
from app.services.eda_engine import analyze_dataset

router = APIRouter(
    prefix="/api/datasets",
    tags=["Exploratory Data Analysis"],
)


@router.get("/{dataset_id}/eda")
def get_dataset_eda(
    dataset_id: str,
    bins: int = Query(default=20, ge=5, le=50),
):
    dataset = get_dataset(dataset_id)
    if dataset is None:
        raise HTTPException(status_code=404, detail="Dataset not found")

    try:
        result = analyze_dataset(
            dataset["file_path"],
            dataset["file_format"],
            bins=bins,
        )
        return {
            "dataset_id": dataset_id,
            "filename": dataset["original_filename"],
            **result,
        }
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"EDA failed: {str(error)}")
