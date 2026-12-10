
from unittest.mock import patch

from ai_agent.agent import process_request
from ai_agent.contracts import (
    AgentRequest,
    AnalysisPlan,
    DatasetColumn,
    DatasetProfile,
    Domain,
    Intent,
    AnalyticsOperation,
)


# --------------------------------------------------
# 1. TEST HELPERS
# --------------------------------------------------

def create_profile():
    return DatasetProfile(
        dataset_id="sales_001",
        row_count=100,
        columns=[
            DatasetColumn(
                name="sales_amount",
                data_type="float64",
            ),
            DatasetColumn(
                name="region",
                data_type="str",
            ),
        ],
    )


def create_request():
    return AgentRequest(
        question="What is the total sales amount?",
        dataset_id="sales_001",
        domain=Domain.SALES,
        dataset_profile=create_profile(),
    )


def create_valid_plan():
    return AnalysisPlan(
        intent=Intent.AGGREGATE,
        operation=AnalyticsOperation.SUM,
        column="sales_amount",
        needs_clarification=False,
    )


# --------------------------------------------------
# 2. EXISTING AGENT TESTS
# --------------------------------------------------

def test_agent_executes_valid_aggregation():

    request = create_request()
    mock_plan = create_valid_plan()

    backend_result = {
        "dataset_id": "sales_001",
        "operation": "sum",
        "column": "sales_amount",
        "filtered_rows": 100,
        "result": 250000,
    }

    with patch(
        "ai_agent.agent.create_analysis_plan",
        return_value=mock_plan,
    ), patch(
        "ai_agent.agent.execute_analytics_request",
        return_value=backend_result,
    ) as mock_execute:

        response = process_request(request)

    assert response.status == "success"
    assert response.plan == mock_plan
    assert response.results == backend_result

    mock_execute.assert_called_once_with(
        dataset_id="sales_001",
        plan=mock_plan,
    )


def test_agent_stops_when_clarification_is_required():

    request = create_request()

    mock_plan = AnalysisPlan(
        intent=Intent.AGGREGATE,
        needs_clarification=True,
        clarification_question=(
            "Should I calculate total sales or profit?"
        ),
    )

    with patch(
        "ai_agent.agent.create_analysis_plan",
        return_value=mock_plan,
    ), patch(
        "ai_agent.agent.execute_analytics_request",
    ) as mock_execute:

        response = process_request(request)

    assert response.status == "needs_clarification"
    assert response.plan.needs_clarification is True
    assert "total sales or profit" in response.answer
    assert response.results is None

    mock_execute.assert_not_called()


def test_agent_returns_error_when_planner_fails():

    request = create_request()

    with patch(
        "ai_agent.agent.create_analysis_plan",
        side_effect=ValueError("Invalid analysis plan"),
    ), patch(
        "ai_agent.agent.execute_analytics_request",
    ) as mock_execute:

        response = process_request(request)

    assert response.status == "error"
    assert response.plan is None
    assert "Invalid analysis plan" in response.answer

    mock_execute.assert_not_called()


def test_agent_does_not_execute_unsupported_intent():

    request = create_request()

    mock_plan = AnalysisPlan(
        intent=Intent.PROFILE,
        needs_clarification=False,
    )

    with patch(
        "ai_agent.agent.create_analysis_plan",
        return_value=mock_plan,
    ), patch(
        "ai_agent.agent.execute_analytics_request",
    ) as mock_execute:

        response = process_request(request)

    assert response.status == "error"
    assert "not yet supported" in response.answer

    mock_execute.assert_not_called()


def test_agent_handles_backend_failure():

    request = create_request()
    mock_plan = create_valid_plan()

    with patch(
        "ai_agent.agent.create_analysis_plan",
        return_value=mock_plan,
    ), patch(
        "ai_agent.agent.execute_analytics_request",
        side_effect=RuntimeError("Backend unavailable"),
    ):

        response = process_request(request)

    assert response.status == "error"
    assert response.plan == mock_plan
    assert "Backend unavailable" in response.answer
    assert response.results is None


# --------------------------------------------------
# 3. AUTOMATIC DATASET PROFILE TESTS
# --------------------------------------------------

def test_agent_fetches_profile_when_missing():

    request = create_request().model_copy(
        update={"dataset_profile": None}
    )

    profile = create_profile()
    mock_plan = create_valid_plan()

    with patch(
        "ai_agent.agent.fetch_dataset_profile",
        return_value=profile,
    ) as mock_fetch, patch(
        "ai_agent.agent.create_analysis_plan",
        return_value=mock_plan,
    ) as mock_planner, patch(
        "ai_agent.agent.execute_analytics_request",
        return_value={"result": 250000},
    ):

        response = process_request(request)

    assert response.status == "success"

    mock_fetch.assert_called_once_with("sales_001")

    planner_request = mock_planner.call_args.args[0]

    assert planner_request.dataset_profile == profile


def test_agent_reuses_supplied_profile():

    request = create_request()
    mock_plan = create_valid_plan()

    with patch(
        "ai_agent.agent.fetch_dataset_profile"
    ) as mock_fetch, patch(
        "ai_agent.agent.create_analysis_plan",
        return_value=mock_plan,
    ), patch(
        "ai_agent.agent.execute_analytics_request",
        return_value={"result": 250000},
    ):

        response = process_request(request)

    assert response.status == "success"

    mock_fetch.assert_not_called()


def test_agent_returns_error_when_profile_fetch_fails():

    request = create_request().model_copy(
        update={"dataset_profile": None}
    )

    with patch(
        "ai_agent.agent.fetch_dataset_profile",
        side_effect=RuntimeError("Backend unavailable"),
    ), patch(
        "ai_agent.agent.create_analysis_plan"
    ) as mock_planner:

        response = process_request(request)

    assert response.status == "error"
    assert "Unable to fetch dataset profile" in response.answer
    assert "Backend unavailable" in response.answer
    assert response.plan is None

    mock_planner.assert_not_called()
