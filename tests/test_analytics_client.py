
from unittest.mock import MagicMock, patch

import pytest

from ai_agent.analytics_client import execute_analytics_request
from ai_agent.contracts import (
    AnalysisPlan,
    AnalyticsOperation,
    FilterCondition,
    FilterOperator,
    Intent,
)


def create_plan():
    return AnalysisPlan(
        intent=Intent.AGGREGATE,
        operation=AnalyticsOperation.SUM,
        column="sales_amount",
        group_by="region",
        filters=[
            FilterCondition(
                column="region",
                operator=FilterOperator.EQ,
                value="South",
            )
        ],
        sort_by="result",
        ascending=False,
        limit=50,
    )


def test_http_client_sends_correct_backend_request():

    plan = create_plan()

    expected_result = {
        "dataset_id": "sales_001",
        "operation": "sum",
        "group_by": "region",
        "column": "sales_amount",
        "filtered_rows": 25,
        "result_count": 1,
        "results": [
            {"region": "South", "result": 50000}
        ],
    }

    mock_response = MagicMock()
    mock_response.json.return_value = expected_result

    mock_client = MagicMock()
    mock_client.__enter__.return_value.post.return_value = (
        mock_response
    )

    with patch(
        "ai_agent.analytics_client.httpx.Client",
        return_value=mock_client,
    ):

        result = execute_analytics_request(
            dataset_id="sales_001",
            plan=plan,
        )

    assert result == expected_result

    mock_client.__enter__.return_value.post.assert_called_once_with(
        "http://127.0.0.1:8000/api/datasets/sales_001/analytics",
        json={
            "operation": "sum",
            "column": "sales_amount",
            "group_by": "region",
            "filters": [
                {
                    "column": "region",
                    "operator": "eq",
                    "value": "South",
                }
            ],
            "sort_by": "result",
            "ascending": False,
            "limit": 50,
        },
    )


def test_http_client_refuses_clarification_plan():

    plan = AnalysisPlan(
        intent=Intent.AGGREGATE,
        needs_clarification=True,
        clarification_question="Which metric should I use?",
    )

    with patch(
        "ai_agent.analytics_client.httpx.Client"
    ) as mock_client:

        with pytest.raises(
            ValueError,
            match="needs clarification",
        ):
            execute_analytics_request(
                dataset_id="sales_001",
                plan=plan,
            )

    mock_client.assert_not_called()
