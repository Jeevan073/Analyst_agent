import json
from unittest.mock import patch

import pytest
from pydantic import ValidationError

from ai_agent.contracts import (
    AgentRequest, DatasetColumn, DatasetProfile, Domain, FilterCondition
)
from ai_agent.planner import create_analysis_plan, normalize_plan_data


def make_request(question):
    return AgentRequest(
        question=question,
        dataset_id="demo",
        domain=Domain.SALES,
        dataset_profile=DatasetProfile(
            dataset_id="demo",
            columns=[
                DatasetColumn(name="Sales", data_type="float"),
                DatasetColumn(name="Profit", data_type="float"),
                DatasetColumn(name="State", data_type="object"),
            ],
        ),
    )


def test_in_filter_requires_list():
    with pytest.raises(ValidationError):
        FilterCondition(column="State", operator="in", value="California")


def test_contains_filter_requires_scalar():
    with pytest.raises(ValidationError):
        FilterCondition(column="State", operator="contains", value=["Cal"])


def test_null_filters_normalize_to_empty_list():
    plan = normalize_plan_data({
        "intent": "aggregate", "operation": "count_rows", "filters": None
    })
    assert plan["filters"] == []


def test_non_list_filters_are_rejected():
    with pytest.raises(ValueError, match="filters must be a list"):
        normalize_plan_data({
            "intent": "aggregate", "operation": "count_rows",
            "filters": {"column": "State"},
        })


def test_planner_accepts_multiple_filters():
    payload = {
        "intent": "aggregate", "operation": "sum", "column": "Sales",
        "group_by": "State",
        "filters": [
            {"column": "State", "operator": "eq", "value": "California"},
            {"column": "Profit", "operator": "gt", "value": 200},
        ],
        "sort_by": None, "ascending": True, "limit": 100,
        "needs_clarification": False, "clarification_question": None,
        "assumptions": [],
    }
    with patch("ai_agent.planner.generate_response", return_value=json.dumps(payload)):
        plan = create_analysis_plan(make_request("Total sales in California above 200 profit"))
    assert len(plan.filters) == 2
    assert plan.filters[1].operator.value == "gt"


def test_planner_accepts_top_n_result_sort():
    payload = {
        "intent": "aggregate", "operation": "sum", "column": "Sales",
        "group_by": "State", "filters": [], "sort_by": "result",
        "ascending": False, "limit": 5, "needs_clarification": False,
        "clarification_question": None, "assumptions": [],
    }
    with patch("ai_agent.planner.generate_response", return_value=json.dumps(payload)):
        plan = create_analysis_plan(make_request("Top 5 states by sales"))
    assert plan.sort_by == "result"
    assert plan.ascending is False
    assert plan.limit == 5


def test_planner_rejects_unknown_filter_column():
    payload = {
        "intent": "aggregate", "operation": "count_rows", "column": None,
        "group_by": None,
        "filters": [{"column": "NotAColumn", "operator": "eq", "value": "x"}],
        "sort_by": None, "ascending": True, "limit": 100,
        "needs_clarification": False, "clarification_question": None,
        "assumptions": [],
    }
    with patch("ai_agent.planner.generate_response", return_value=json.dumps(payload)):
        with pytest.raises(ValueError, match="Unknown dataset column"):
            create_analysis_plan(make_request("Count rows where NotAColumn is x"))
