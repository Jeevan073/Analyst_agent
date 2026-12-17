
from unittest.mock import patch

import pytest
from ai_agent.agent import conversation_memory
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



def test_agent_handles_profile_intent():

    request = create_request()

    profile_data = {
        "total_rows": 100,
        "total_columns": 2,
        "duplicate_rows": 5,
        "memory_usage_bytes": 4096,
        "columns": [
            {
                "column_name": "sales_amount",
                "data_type": "float64",
                "missing_values": 2,
                "missing_percentage": 2.0,
                "unique_values": 80,
                "sample_values": [100.5, 200.0],
            },
            {
                "column_name": "region",
                "data_type": "object",
                "missing_values": 0,
                "missing_percentage": 0.0,
                "unique_values": 4,
                "sample_values": ["West", "East"],
            },
        ],
    }

    request = request.model_copy(
        update={
            "dataset_profile": request.dataset_profile.model_copy(
                update={"profile_data": profile_data}
            )
        }
    )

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

    assert response.status == "success"
    assert "Dataset Overview" in response.answer
    assert "Total rows: 100" in response.answer
    assert "Total columns: 2" in response.answer
    assert "sales_amount" in response.answer
    assert "region" in response.answer

    assert response.results is not None
    assert response.results["duplicate_rows"] == 5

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

def test_agent_remembers_previous_conversation():

    session_id = "multi_turn_test_001"

    conversation_memory.clear_session(session_id)

    first_request = create_request().model_copy(
        update={"session_id": session_id}
    )

    second_request = create_request().model_copy(
        update={
            "session_id": session_id,
            "question": "Now show only the West region.",
        }
    )

    first_plan = create_valid_plan()

    second_plan = create_valid_plan().model_copy(
        update={"group_by": "region"}
    )

    backend_result = {
        "filtered_rows": 100,
        "result": 250000,
    }

    try:
        with patch(
            "ai_agent.agent.create_analysis_plan",
            side_effect=[first_plan, second_plan],
        ) as mock_planner, patch(
            "ai_agent.agent.execute_analytics_request",
            return_value=backend_result,
        ):

            first_response = process_request(first_request)

            assert first_response.status == "success"

            second_response = process_request(second_request)

            assert second_response.status == "success"

        # First interaction should not contain previous context.
        assert mock_planner.call_args_list[0].kwargs == {}

        # Second interaction should receive previous context.
        second_call = mock_planner.call_args_list[1]

        context = second_call.kwargs["conversation_context"]

        assert "What is the total sales amount?" in context
        assert "The total sales_amount is 250,000." in context

        # Both interactions should be saved.
        session = conversation_memory.get_session(
            session_id,
            "sales_001",
        )

        assert len(session.turns) == 2

    finally:
        conversation_memory.clear_session(session_id)

def test_agent_keeps_separate_sessions_isolated():

    session_a = "isolation_test_A"
    session_b = "isolation_test_B"

    conversation_memory.clear_session(session_a)
    conversation_memory.clear_session(session_b)

    request_a = create_request().model_copy(
        update={"session_id": session_a}
    )

    request_b = create_request().model_copy(
        update={
            "session_id": session_b,
            "question": "Show average sales.",
        }
    )

    plan = create_valid_plan()

    try:
        with patch(
            "ai_agent.agent.create_analysis_plan",
            return_value=plan,
        ), patch(
            "ai_agent.agent.execute_analytics_request",
            return_value={
                "filtered_rows": 100,
                "result": 250000,
            },
        ):

            process_request(request_a)
            process_request(request_b)

        context_a = conversation_memory.get_context(
            session_a,
            "sales_001",
        )

        context_b = conversation_memory.get_context(
            session_b,
            "sales_001",
        )

        assert "What is the total sales amount?" in context_a
        assert "Show average sales." not in context_a

        assert "Show average sales." in context_b
        assert "What is the total sales amount?" not in context_b

    finally:
        conversation_memory.clear_session(session_a)
        conversation_memory.clear_session(session_b)

def test_agent_does_not_reuse_context_after_dataset_changes():

    session_id = "dataset_isolation_test"

    conversation_memory.clear_session(session_id)

    request_a = create_request().model_copy(
        update={"session_id": session_id}
    )

    request_b = create_request().model_copy(
        update={
            "session_id": session_id,
            "dataset_id": "customers_001",
            "question": "Show customer count.",
        }
    )

    plan = create_valid_plan()

    try:
        with patch(
            "ai_agent.agent.create_analysis_plan",
            return_value=plan,
        ) as mock_planner, patch(
            "ai_agent.agent.execute_analytics_request",
            return_value={
                "filtered_rows": 100,
                "result": 250000,
            },
        ):

            process_request(request_a)
            process_request(request_b)

        # The new dataset must start with empty context.
        second_call = mock_planner.call_args_list[1]

        assert second_call.kwargs == {}

        session = conversation_memory.get_session(
            session_id,
            "customers_001",
        )

        assert len(session.turns) == 1
        assert session.turns[0].question == "Show customer count."

    finally:
        conversation_memory.clear_session(session_id)


# --------------------------------------------------
# TARGETED PROFILE ANSWER REGRESSION TESTS
# --------------------------------------------------

def test_agent_answers_duplicate_question_without_full_overview():
    from ai_agent.agent import generate_profile_answer

    profile = create_profile().model_copy(update={
        "profile_data": {
            "total_rows": 100,
            "total_columns": 2,
            "duplicate_rows": 0,
            "columns": [
                {"column_name": "sales_amount", "missing_values": 0},
                {"column_name": "region", "missing_values": 0},
            ],
        }
    })

    answer = generate_profile_answer(
        profile,
        "How many duplicate rows are present?",
    )

    assert answer == "There are no duplicate rows in this dataset."
    assert "Dataset Overview" not in answer


def test_agent_answers_missing_values_question_directly():
    from ai_agent.agent import generate_profile_answer

    profile = create_profile().model_copy(update={
        "profile_data": {
            "total_rows": 100,
            "total_columns": 2,
            "duplicate_rows": 0,
            "columns": [
                {"column_name": "sales_amount", "missing_values": 3},
                {"column_name": "region", "missing_values": 0},
            ],
        }
    })

    answer = generate_profile_answer(
        profile,
        "Are there any missing values?",
    )

    assert "3 missing values" in answer
    assert "sales_amount: 3" in answer
    assert "Dataset Overview" not in answer


@pytest.mark.parametrize("intent", [Intent.TREND, Intent.COMPARE])
def test_agent_executes_grouped_trend_and_compare_plans(intent):
    request = create_request()
    plan = AnalysisPlan(
        intent=intent,
        operation=AnalyticsOperation.MEAN,
        column="sales_amount",
        group_by="region",
    )
    backend_result = {
        "operation": "mean",
        "column": "sales_amount",
        "group_by": "region",
        "filtered_rows": 100,
        "results": [
            {"region": "West", "result": 120.0},
            {"region": "East", "result": 100.0},
        ],
    }

    with patch(
        "ai_agent.agent.create_analysis_plan",
        return_value=plan,
    ), patch(
        "ai_agent.agent.execute_analytics_request",
        return_value=backend_result,
    ) as mock_execute:
        response = process_request(request)

    assert response.status == "success"
    assert response.results == backend_result
    assert "West" in response.answer
    mock_execute.assert_called_once_with(
        dataset_id=request.dataset_id,
        plan=plan,
    )
