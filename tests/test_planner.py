
import json
from unittest.mock import patch

import pytest

from ai_agent.contracts import (
    AgentRequest,
    DatasetProfile,
    DatasetColumn,
    Domain,
)
from ai_agent.planner import create_analysis_plan


def create_sales_request():
    """Create a reusable sales dataset request."""

    return AgentRequest(
        question="What is the total sales amount for each region?",
        dataset_id="sales_001",
        domain=Domain.SALES,
        dataset_profile=DatasetProfile(
            dataset_id="sales_001",
            columns=[
                DatasetColumn(name="product", data_type="object"),
                DatasetColumn(name="sales_amount", data_type="float"),
                DatasetColumn(name="region", data_type="object"),
            ],
        ),
    )


def valid_plan_data():
    """Return a valid aggregation plan."""

    return {
        "intent": "aggregate",
        "operation": "sum",
        "column": "sales_amount",
        "group_by": "region",
        "filters": [],
        "ascending": True,
        "limit": 100,
        "needs_clarification": False,
        "assumptions": [],
    }


def test_planner_creates_sales_aggregation():
    """Integration test using the actual local Qwen model."""

    request = create_sales_request()

    plan = create_analysis_plan(request)

    assert plan.operation == "sum"
    assert plan.column == "sales_amount"
    assert plan.group_by == "region"
    assert plan.needs_clarification is False


def test_planner_uses_valid_llm_response():
    """Test planner using a mocked valid LLM response."""

    request = create_sales_request()

    mock_response = json.dumps(valid_plan_data())

    with patch(
        "ai_agent.planner.generate_response",
        return_value=mock_response,
    ):
        plan = create_analysis_plan(request)

    assert plan.intent.value == "aggregate"
    assert plan.operation.value == "sum"
    assert plan.column == "sales_amount"
    assert plan.group_by == "region"


def test_planner_rejects_malformed_json():
    """Reject invalid JSON returned by the LLM."""

    with patch(
        "ai_agent.planner.generate_response",
        return_value='{"intent": "aggregate"',
    ):
        with pytest.raises(ValueError, match="invalid JSON"):
            create_analysis_plan(create_sales_request())


def test_planner_rejects_invalid_dataset_column():
    """Reject a column that does not exist in the dataset."""

    data = valid_plan_data()
    data["column"] = "revenue"

    with patch(
        "ai_agent.planner.generate_response",
        return_value=json.dumps(data),
    ):
        with pytest.raises(ValueError, match="Unknown dataset column"):
            create_analysis_plan(create_sales_request())


def test_planner_rejects_invalid_group_by_column():
    """Reject an unknown grouping column."""

    data = valid_plan_data()
    data["group_by"] = "department"

    with patch(
        "ai_agent.planner.generate_response",
        return_value=json.dumps(data),
    ):
        with pytest.raises(ValueError, match="Unknown dataset column"):
            create_analysis_plan(create_sales_request())


def test_planner_rejects_unsupported_operation():
    """Reject analytics operations unsupported by the backend."""

    data = valid_plan_data()
    data["operation"] = "mode"

    with patch(
        "ai_agent.planner.generate_response",
        return_value=json.dumps(data),
    ):
        with pytest.raises(ValueError, match="Invalid analysis plan"):
            create_analysis_plan(create_sales_request())


def test_planner_rejects_missing_operation():
    """Reject aggregation plans without an operation."""

    data = valid_plan_data()
    data["operation"] = None

    with patch(
        "ai_agent.planner.generate_response",
        return_value=json.dumps(data),
    ):
        with pytest.raises(ValueError, match="Invalid analysis plan"):
            create_analysis_plan(create_sales_request())


def test_planner_handles_empty_llm_response():
    """Reject empty LLM responses."""

    with patch(
        "ai_agent.planner.generate_response",
        return_value="",
    ):
        with pytest.raises(ValueError, match="empty response"):
            create_analysis_plan(create_sales_request())


def test_planner_rejects_multiple_group_by_columns():
    """Reject multiple grouping columns."""

    data = valid_plan_data()
    data["group_by"] = ["region", "product"]

    with patch(
        "ai_agent.planner.generate_response",
        return_value=json.dumps(data),
    ):
        with pytest.raises(ValueError, match="Multiple group_by columns"):
            create_analysis_plan(create_sales_request())

# --------------------------------------------------
# CLARIFICATION TESTS
# --------------------------------------------------


def test_planner_accepts_clarification_response():
    """Accept a valid clarification plan without an operation."""

    request = create_sales_request()

    mock_response = json.dumps({
        "intent": "aggregate",
        "operation": None,
        "column": None,
        "group_by": "region",
        "filters": [],
        "sort_by": None,
        "ascending": True,
        "limit": 100,
        "needs_clarification": True,
        "clarification_question": (
            "Should performance mean total sales, "
            "profit, or number of orders?"
        ),
        "assumptions": [],
    })

    with patch(
        "ai_agent.planner.generate_response",
        return_value=mock_response,
    ):
        plan = create_analysis_plan(request)

    assert plan.needs_clarification is True
    assert plan.operation is None
    assert plan.column is None
    assert plan.clarification_question is not None


def test_planner_rejects_clarification_without_question():
    """Reject clarification responses without a question."""

    request = create_sales_request()

    mock_response = json.dumps({
        "intent": "aggregate",
        "operation": None,
        "column": None,
        "group_by": None,
        "filters": [],
        "sort_by": None,
        "ascending": True,
        "limit": 100,
        "needs_clarification": True,
        "clarification_question": None,
        "assumptions": [],
    })

    with patch(
        "ai_agent.planner.generate_response",
        return_value=mock_response,
    ):
        with pytest.raises(
            ValueError,
            match="Invalid analysis plan",
        ):
            create_analysis_plan(request)


def test_planner_rejects_empty_clarification_question():
    """Reject empty clarification questions."""

    request = create_sales_request()

    mock_response = json.dumps({
        "intent": "aggregate",
        "operation": None,
        "column": None,
        "group_by": None,
        "filters": [],
        "sort_by": None,
        "ascending": True,
        "limit": 100,
        "needs_clarification": True,
        "clarification_question": "   ",
        "assumptions": [],
    })

    with patch(
        "ai_agent.planner.generate_response",
        return_value=mock_response,
    ):
        with pytest.raises(
            ValueError,
            match="Invalid analysis plan",
        ):
            create_analysis_plan(request)
# --------------------------------------------------
# ALL 8 ANALYTICS OPERATIONS
# --------------------------------------------------

@pytest.mark.parametrize(
    "operation,column",
    [
        ("count", "sales_amount"),
        ("count_rows", None),
        ("sum", "sales_amount"),
        ("mean", "sales_amount"),
        ("median", "sales_amount"),
        ("min", "sales_amount"),
        ("max", "sales_amount"),
        ("distinct_count", "product"),
    ],
)
def test_planner_accepts_all_supported_operations(operation, column):
    """Accept every analytics operation supported by the backend."""

    data = valid_plan_data()
    data["operation"] = operation
    data["column"] = column
    data["group_by"] = None

    with patch(
        "ai_agent.planner.generate_response",
        return_value=json.dumps(data),
    ):
        plan = create_analysis_plan(create_sales_request())

    assert plan.operation.value == operation
    assert plan.column == column
def create_top_n_request(question, columns):
    """Create a request for Top-N planner regression tests."""

    return AgentRequest(
        question=question,
        dataset_id="top_n_001",
        domain=Domain.SALES,
        dataset_profile=DatasetProfile(
            dataset_id="top_n_001",
            columns=[
                DatasetColumn(name=name, data_type=data_type)
                for name, data_type in columns
            ],
        ),
    )
@pytest.mark.parametrize(
    "question,columns,group_by,metric,limit,ascending",
    [
        (
            "Show me the top 5 products by sales",
            [
                ("Product Name", "object"),
                ("Sales", "float"),
            ],
            "Product Name",
            "Sales",
            5,
            False,
        ),
        (
            "Show me the top 10 customers by profit",
            [
                ("Customer Name", "object"),
                ("Profit", "float"),
            ],
            "Customer Name",
            "Profit",
            10,
            False,
        ),
        (
            "Show me the bottom 5 states by sales",
            [
                ("State", "object"),
                ("Sales", "float"),
            ],
            "State",
            "Sales",
            5,
            True,
        ),
    ],
)
def test_planner_handles_top_n_requests(
    question,
    columns,
    group_by,
    metric,
    limit,
    ascending,
):
    """Preserve grouping, metric, sorting, and limit for Top-N requests."""

    data = {
        "intent": "aggregate",
        "operation": "sum",
        "column": metric,
        "group_by": group_by,
        "filters": [],
        "sort_by": "result",
        "ascending": ascending,
        "limit": limit,
        "needs_clarification": False,
        "assumptions": [],
    }

    request = create_top_n_request(question, columns)

    with patch(
        "ai_agent.planner.generate_response",
        return_value=json.dumps(data),
    ):
        plan = create_analysis_plan(request)

    assert plan.operation.value == "sum"
    assert plan.column == metric
    assert plan.group_by == group_by
    assert plan.sort_by == "result"
    assert plan.ascending is ascending
    assert plan.limit == limit

# --------------------------------------------------
# DATASET PROFILE / QUALITY INTENT ROUTING
# --------------------------------------------------

@pytest.mark.parametrize(
    "question",
    [
        "Are there any missing values in the cleaned dataset?",
        "How many duplicate rows are present?",
        "Show me the data quality of this dataset.",
        "Give me a dataset overview.",
    ],
)
def test_planner_routes_dataset_quality_questions_to_profile(question):
    request = create_sales_request().model_copy(
        update={"question": question}
    )

    with patch("ai_agent.planner.generate_response") as mock_generate:
        plan = create_analysis_plan(request)

    assert plan.intent.value == "profile"
    assert plan.operation is None
    mock_generate.assert_not_called()


def test_planner_uses_columns_from_an_unfamiliar_enterprise_dataset():
    request = AgentRequest(
        question="What is the average delivery duration by traffic condition?",
        dataset_id="logistics_001",
        domain=Domain.ENTERPRISE,
        dataset_profile=DatasetProfile(
            dataset_id="logistics_001",
            columns=[
                DatasetColumn(name="delivery_duration", data_type="float64"),
                DatasetColumn(name="traffic_condition", data_type="object"),
            ],
        ),
    )
    data = {
        "intent": "aggregate",
        "operation": "mean",
        "column": "delivery_duration",
        "group_by": "traffic_condition",
        "filters": [],
        "sort_by": None,
        "ascending": True,
        "limit": 100,
        "needs_clarification": False,
        "clarification_question": None,
        "assumptions": [],
    }

    with patch(
        "ai_agent.planner.generate_response",
        return_value=json.dumps(data),
    ):
        plan = create_analysis_plan(request)

    assert plan.column == "delivery_duration"
    assert plan.group_by == "traffic_condition"



@pytest.mark.parametrize(
    ("question", "expected_group"),
    [
        ("Average delivery time by traffic level.", "Traffic_Level"),
        ("Compare average delivery time across time of day.", "Time_of_Day"),
    ],
)
def test_planner_routes_grouped_delivery_statistics_to_aggregate(
    question,
    expected_group,
):
    request = AgentRequest(
        question=question,
        dataset_id="zomato_001",
        domain=Domain.ENTERPRISE,
        dataset_profile=DatasetProfile(
            dataset_id="zomato_001",
            columns=[
                DatasetColumn(name="Distance_km", data_type="float64"),
                DatasetColumn(name="Traffic_Level", data_type="object"),
                DatasetColumn(name="Time_of_Day", data_type="object"),
                DatasetColumn(name="Delivery_Time_min", data_type="int64"),
            ],
        ),
    )

    plan = create_analysis_plan(request)

    assert plan.intent.value == "aggregate"
    assert plan.operation.value == "mean"
    assert plan.column == "Delivery_Time_min"
    assert plan.group_by == expected_group


@pytest.mark.parametrize(
    ("question", "ascending"),
    [
        ("Which Traffic_Level has the highest average Preparation_Time_min?", False),
        ("Which Traffic_Level has the lowest average Preparation_Time_min?", True),
    ],
)
def test_planner_routes_highest_lowest_grouped_average_to_aggregate(
    question,
    ascending,
):
    """Rank categories by a numeric measure when the question omits 'by'."""

    request = AgentRequest(
        question=question,
        dataset_id="zomato_001",
        domain=Domain.ENTERPRISE,
        dataset_profile=DatasetProfile(
            dataset_id="zomato_001",
            columns=[
                DatasetColumn(name="Order_ID", data_type="int64"),
                DatasetColumn(name="Preparation_Time_min", data_type="float64"),
                DatasetColumn(name="Traffic_Level", data_type="object"),
            ],
        ),
    )

    plan = create_analysis_plan(request)

    assert plan.intent.value == "aggregate"
    assert plan.operation.value == "mean"
    assert plan.column == "Preparation_Time_min"
    assert plan.group_by == "Traffic_Level"
    assert plan.sort_by == "result"
    assert plan.ascending is ascending


@pytest.mark.parametrize(
    "question,granularity",
    [
        ("Show monthly total Sales_Amount by Order_Date", "month"),
        ("Show quarterly total Sales_Amount by Order_Date", "quarter"),
        ("Show yearly total Sales_Amount by Order_Date", "year"),
    ],
)
def test_planner_detects_date_granularity(question, granularity):
    request = AgentRequest(
        question=question,
        dataset_id="sales_dates",
        domain=Domain.SALES,
        dataset_profile=DatasetProfile(
            dataset_id="sales_dates",
            columns=[
                DatasetColumn(name="Order_Date", data_type="datetime64[ns]"),
                DatasetColumn(name="Sales_Amount", data_type="float64"),
            ],
        ),
    )

    plan = create_analysis_plan(request)

    assert plan.operation.value == "sum"
    assert plan.column == "Sales_Amount"
    assert plan.group_by == "Order_Date"
    assert plan.date_granularity == granularity
