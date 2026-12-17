
from typing import List

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.storage.dataset_registry import get_dataset
from app.services.cleaning import (
    generate_cleaning_proposals,
    apply_cleaning,
    get_cleaning_lineage
)

router = APIRouter(
    prefix="/api/datasets",
    tags=["Data Cleaning"]
)


class CleaningApplyRequest(BaseModel):
    approved_proposal_ids: List[str]


@router.get("/{dataset_id}/cleaning/lineage")
def get_dataset_cleaning_lineage(dataset_id: str):
    dataset = get_dataset(dataset_id)
    if dataset is None:
        raise HTTPException(status_code=404, detail="Dataset not found")

    try:
        return {
            "dataset_id": dataset_id,
            "lineage": get_cleaning_lineage(dataset_id),
        }
    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Could not retrieve cleaning lineage: {str(error)}"
        )


# Generate cleaning proposals
@router.post("/{dataset_id}/cleaning/proposals")
def get_cleaning_proposals(dataset_id: str):

    dataset = get_dataset(dataset_id)

    if dataset is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    try:
        result = generate_cleaning_proposals(
            dataset["file_path"],
            dataset["file_format"]
        )

        return {
            "dataset_id": dataset_id,
            **result
        }

    except Exception as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


# Apply approved cleaning operations
@router.post("/{dataset_id}/cleaning/apply")
def apply_dataset_cleaning(
    dataset_id: str,
    request: CleaningApplyRequest
):

    dataset = get_dataset(dataset_id)

    if dataset is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    try:
        result = apply_cleaning(
            dataset_id,
            dataset["file_path"],
            dataset["file_format"],
            request.approved_proposal_ids,
            dataset.get("original_filename")
        )

        return result

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Cleaning failed: {str(error)}"
        )
