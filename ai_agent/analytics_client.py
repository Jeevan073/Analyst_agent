
import os
from urllib.parse import quote
from typing import Any

import httpx

from ai_agent.contracts import AnalysisPlan


DEFAULT_BACKEND_URL = "http://127.0.0.1:8000"
DEFAULT_TIMEOUT = 30.0


def execute_analytics_request(
    dataset_id: str,
    plan: AnalysisPlan,
) -> dict[str, Any]:
    """
    Send a validated analytics plan to the FastAPI backend.

    The backend performs all analytics calculations.
    This client only handles HTTP communication.
    """

    if plan.needs_clarification:
        raise ValueError(
            "Cannot execute a plan that needs clarification."
        )

    if plan.operation is None:
        raise ValueError(
            "An analytics operation is required."
        )

    backend_url = os.getenv(
        "ANALYTICS_BACKEND_URL",
        DEFAULT_BACKEND_URL,
    ).rstrip("/")

    encoded_dataset_id = quote(dataset_id, safe="")

    endpoint = (
        f"{backend_url}/api/datasets/"
        f"{encoded_dataset_id}/analytics"
    )

    # Send only fields accepted by the backend API.
    payload = {
        "operation": plan.operation.value,
        "column": plan.column,
        "group_by": plan.group_by,
        "filters": [
            item.model_dump(mode="json")
            for item in plan.filters
        ],
        "sort_by": plan.sort_by,
        "ascending": plan.ascending,
        "limit": plan.limit,
    }

    try:
        with httpx.Client(timeout=DEFAULT_TIMEOUT) as client:
            response = client.post(
                endpoint,
                json=payload,
            )

            response.raise_for_status()

            result = response.json()

        if not isinstance(result, dict):
            raise RuntimeError(
                "Backend returned an unexpected response format."
            )

        return result

    except httpx.HTTPStatusError as error:
        try:
            backend_detail = error.response.json().get(
                "detail",
                error.response.text,
            )
        except ValueError:
            backend_detail = error.response.text

        raise RuntimeError(
            f"Backend returned HTTP "
            f"{error.response.status_code}: {backend_detail}"
        ) from error

    except httpx.RequestError as error:
        raise RuntimeError(
            "Could not connect to the analytics backend. "
            "Check that the backend is running and "
            f"the URL is correct. Details: {error}"
        ) from error
