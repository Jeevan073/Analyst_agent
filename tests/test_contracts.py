
import pytest

from pydantic import ValidationError

from ai_agent.contracts import (
    AnalysisPlan,
    Intent,
    AnalyticsOperation,
)


def test_valid_aggregation_plan():

    plan = AnalysisPlan(
        intent=Intent.AGGREGATE,
        operation=AnalyticsOperation.SUM,
        column="sales_amount",
        group_by="region"
    )

    assert plan.operation == AnalyticsOperation.SUM
    assert plan.column == "sales_amount"


def test_aggregate_requires_operation():

    with pytest.raises(ValidationError):
        AnalysisPlan(
            intent=Intent.AGGREGATE
        )


def test_aggregate_requires_column():

    with pytest.raises(ValidationError):
        AnalysisPlan(
            intent=Intent.AGGREGATE,
            operation=AnalyticsOperation.SUM
        )


def test_invalid_limit():

    with pytest.raises(ValidationError):
        AnalysisPlan(
            intent=Intent.AGGREGATE,
            operation=AnalyticsOperation.SUM,
            column="sales_amount",
            limit=5000
        )


def test_clarification_requires_question():

    with pytest.raises(ValidationError):
        AnalysisPlan(
            intent=Intent.AGGREGATE,
            operation=AnalyticsOperation.SUM,
            column="sales_amount",
            needs_clarification=True
        )
