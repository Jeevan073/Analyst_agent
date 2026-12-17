
from typing import Any, List, Optional, Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.storage.dataset_registry import get_dataset
from app.services.analytics_engine import execute_analytics


router = APIRouter(
    prefix="/api/datasets",
    tags=["Universal Analytics"]
)


class FilterCondition(BaseModel):
    column: str
    operator: Literal[
        "eq", "neq", "gt", "gte",
        "lt", "lte", "contains", "in"
    ]
    value: Any


class AnalyticsRequest(BaseModel):
    operation: Literal[
        "count", "count_rows", "sum", "mean",
        "median", "min", "max", "distinct_count"
    ]

    column: Optional[str] = None
    group_by: Optional[str] = None
    date_granularity: Optional[Literal["day", "week", "month", "quarter", "year"]] = None

    filters: List[FilterCondition] = Field(default_factory=list)

    sort_by: Optional[str] = None
    ascending: bool = True

    limit: int = Field(default=100, ge=1, le=1000)


@router.post("/{dataset_id}/analytics")
def analyze_dataset(
    dataset_id: str,
    request: AnalyticsRequest
):
    dataset = get_dataset(dataset_id)

    if dataset is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    try:
        result = execute_analytics(
            file_path=dataset["file_path"],
            file_format=dataset["file_format"],
            operation=request.operation,
            column=request.column,
            group_by=request.group_by,
            date_granularity=request.date_granularity,
            filters=[
                item.model_dump()
                for item in request.filters
            ],
            sort_by=request.sort_by,
            ascending=request.ascending,
            limit=request.limit,
            date_granularity=request.date_granularity
        )

        return {
            "dataset_id": dataset_id,
            "filename": dataset["original_filename"],
            **result
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Analytics failed: {str(error)}"
        )
