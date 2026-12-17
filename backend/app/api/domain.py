
from typing import Literal, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.storage.dataset_registry import get_dataset
from app.services.domain_detection import (
    process_domain,
    save_domain,
    get_saved_domain
)

router = APIRouter(
    prefix="/api/datasets",
    tags=["Domain Detection"]
)


class DomainRequest(BaseModel):
    domain: Optional[
        Literal["sales", "finance", "enterprise", "medical", "real_estate"]
    ] = None


@router.post("/{dataset_id}/domain")
def assign_dataset_domain(
    dataset_id: str,
    request: Optional[DomainRequest] = None
):
    dataset = get_dataset(dataset_id)

    if dataset is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    # Manual domain assignment
    if request and request.domain:
        save_domain(
            dataset_id,
            request.domain,
            "manual"
        )

        return {
            "dataset_id": dataset_id,
            "assigned_domain": request.domain,
            "detection_method": "manual",
            "message": "Domain assigned successfully"
        }

    # Automatic domain detection
    try:
        result = process_domain(dataset)

        suggested_domain = result["suggested_domain"]

        if suggested_domain != "unknown":
            save_domain(
                dataset_id,
                suggested_domain,
                "automatic"
            )

        return {
            "dataset_id": dataset_id,
            "suggested_domain": suggested_domain,
            "candidate_domain": result["candidate_domain"],
            "confidence": result["confidence"],
            "is_ambiguous": result["is_ambiguous"],
            "runner_up_domain": result["runner_up_domain"],
            "reason": result["reason"],
            "detection_method": "automatic",
            "scores": result["scores"],
            "matched_columns": result["matched_columns"]
        }

    except Exception as error:
        raise HTTPException(
            status_code=400,
            detail=f"Domain detection failed: {str(error)}"
        )


@router.get("/{dataset_id}/domain")
def get_dataset_domain(dataset_id: str):
    dataset = get_dataset(dataset_id)

    if dataset is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    saved_domain = get_saved_domain(dataset_id)

    if saved_domain is None:
        return {
            "dataset_id": dataset_id,
            "assigned_domain": None,
            "message": "No domain has been assigned yet"
        }

    return {
        "dataset_id": dataset_id,
        "assigned_domain": saved_domain["domain"],
        "detection_method": saved_domain["detection_method"],
        "updated_at": saved_domain["updated_at"]
    }
