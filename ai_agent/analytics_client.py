
import os
from urllib.parse import quote
from typing import Any

import httpx

from ai_agent.contracts import (
    AnalysisPlan,
    DatasetColumn,
    DatasetProfile,
)


DEFAULT_BACKEND_URL = "http://127.0.0.1:8000"
DEFAULT_TIMEOUT = 30.0


def fetch_dataset_profile(dataset_id: str) -> DatasetProfile:
    """
    Fetch dataset metadata and convert it into the agent's
    DatasetProfile contract.
    """

    backend_url = os.getenv(
        "ANALYTICS_BACKEND_URL",
        DEFAULT_BACKEND_URL,
    ).rstrip("/")

    encoded_dataset_id = quote(dataset_id, safe="")

    endpoint = (
        f"{backend_url}/api/datasets/"
        f"{encoded_dataset_id}/profile"
    )

    try:
        with httpx.Client(timeout=DEFAULT_TIMEOUT) as client:
            response = client.get(endpoint)
            response.raise_for_status()
            result = response.json()

        if not isinstance(result, dict):
            raise RuntimeError(
                "Backend returned an unexpected profile response."
            )

        profile_data = result.get("profile")

        if not isinstance(profile_data, dict):
            raise RuntimeError(
                "Backend profile response is missing profile data."
            )

        raw_columns = profile_data.get("columns")

        if not isinstance(raw_columns, list):
            raise RuntimeError(
                "Backend profile response is missing its columns list."
            )

        columns = []

        for item in raw_columns:
            if not isinstance(item, dict):
                raise RuntimeError(
                    "Backend returned an invalid column definition."
                )

            column_name = item.get("column_name")

            if not isinstance(column_name, str) or not column_name:
                raise RuntimeError(
                    "Backend returned a column without a valid name."
                )

            missing_values = item.get("missing_values")

            columns.append(
                DatasetColumn(
                    name=column_name,
                    data_type=item.get("data_type"),
                    nullable=(
                        missing_values > 0
                        if isinstance(missing_values, (int, float))
                        else None
                    ),
                )
            )

        return DatasetProfile(
            dataset_id=result.get("dataset_id", dataset_id),
            columns=columns,
            row_count=profile_data.get("total_rows"),
        )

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
            "Could not fetch the dataset profile. "
            "Check that the backend is running. "
            f"Details: {error}"
        ) from error

def fetch_dataset_profile(dataset_id: str) -> DatasetProfile:
    """Fetch and convert the dataset profile from the backend."""

    backend_url = os.getenv(
        "ANALYTICS_BACKEND_URL",
        DEFAULT_BACKEND_URL,
    ).rstrip("/")

    encoded_dataset_id = quote(dataset_id, safe="")

    endpoint = (
        f"{backend_url}/api/datasets/"
        f"{encoded_dataset_id}/profile"
    )

    try:
        with httpx.Client(timeout=DEFAULT_TIMEOUT) as client:
            response = client.get(endpoint)
            response.raise_for_status()
            result = response.json()

        if not isinstance(result, dict):
            raise RuntimeError("Unexpected profile response.")

        profile_data = result.get("profile")

        if not isinstance(profile_data, dict):
            raise RuntimeError("Profile data is missing.")

        raw_columns = profile_data.get("columns")

        if not isinstance(raw_columns, list):
            raise RuntimeError("Profile columns are missing.")

        columns = []

        for item in raw_columns:
            if not isinstance(item, dict):
                raise RuntimeError("Invalid column definition.")

            column_name = item.get("column_name")

            if not isinstance(column_name, str) or not column_name:
                raise RuntimeError("Invalid column name.")

            missing_values = item.get("missing_values")

            columns.append(
                DatasetColumn(
                    name=column_name,
                    data_type=item.get("data_type"),
                    nullable=(
                        missing_values > 0
                        if isinstance(missing_values, (int, float))
                        else None
                    ),
                )
            )

        return DatasetProfile(
            dataset_id=result.get("dataset_id", dataset_id),
            columns=columns,
            row_count=profile_data.get("total_rows"),
        )

    except httpx.HTTPStatusError as error:
        try:
            detail = error.response.json().get(
                "detail",
                error.response.text,
            )
        except ValueError:
            detail = error.response.text

        raise RuntimeError(
            f"Backend returned HTTP {error.response.status_code}: {detail}"
        ) from error

    except httpx.RequestError as error:
        raise RuntimeError(
            f"Could not fetch dataset profile: {error}"
        ) from error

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
