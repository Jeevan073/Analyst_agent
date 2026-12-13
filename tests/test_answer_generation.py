
import pytest
from types import SimpleNamespace

from ai_agent.agent import generate_answer


def make_plan(operation, column="Sales", group_by=None, ascending=False):
    return SimpleNamespace(
        operation=SimpleNamespace(value=operation),
        column=column,
        group_by=group_by,
        ascending=ascending,
    )


def test_sum_answer():
    plan = make_plan("sum")

    results = {"result": 1500}

    answer = generate_answer(plan, results)

    assert answer == "The total Sales is 1,500."


def test_mean_answer():
    plan = make_plan("mean", column="Profit")

    results = {"result": 25.5678}

    answer = generate_answer(plan, results)

    assert answer == "The average Profit is 25.57."


def test_count_rows_answer():
    plan = make_plan("count_rows", column=None)

    results = {"result": 100}

    answer = generate_answer(plan, results)

    assert answer == "The total number of rows is 100."


def test_grouped_results_answer():
    plan = make_plan(
        "sum",
        column="Sales",
        group_by="Region",
        ascending=False,
    )

    results = {
        "results": [
            {"Region": "West", "result": 700},
            {"Region": "East", "result": 500},
            {"Region": "South", "result": 300},
        ]
    }

    answer = generate_answer(plan, results)

    assert "West: 700" in answer
    assert "East: 500" in answer
    assert "South: 300" in answer
    assert "highest result is West" in answer


def test_empty_grouped_results():
    plan = make_plan(
        "sum",
        column="Sales",
        group_by="Region",
    )

    results = {"results": []}

    answer = generate_answer(plan, results)

    assert answer == "No grouped results were returned."


def test_missing_single_result():
    plan = make_plan("sum")

    results = {"result": None}

    answer = generate_answer(plan, results)

    assert answer == "The backend returned no numeric result."


def test_distinct_count_answer():
    plan = make_plan(
        "distinct_count",
        column="Customer Name",
    )

    results = {"result": 793}

    answer = generate_answer(plan, results)

    assert answer == (
        "The number of distinct values in Customer Name is 793."
    )
