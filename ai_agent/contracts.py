from enum import Enum
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field, model_validator


class Domain(str, Enum):
    SALES = "sales"
    FINANCE = "finance"
    ENTERPRISE = "enterprise"
    MEDICAL = "medical"
    REAL_ESTATE = "real_estate"


class Intent(str, Enum):
    PROFILE = "profile"
    CLEAN = "clean"
    AGGREGATE = "aggregate"
    COMPARE = "compare"
    TREND = "trend"
    CHART = "chart"
    EXPLAIN = "explain"


class AnalyticsOperation(str, Enum):
    COUNT = "count"
    COUNT_ROWS = "count_rows"
    SUM = "sum"
    MEAN = "mean"
    MEDIAN = "median"
    MIN = "min"
    MAX = "max"
    DISTINCT_COUNT = "distinct_count"


class FilterOperator(str, Enum):
    EQ = "eq"
    NEQ = "neq"
    GT = "gt"
    GTE = "gte"
    LT = "lt"
    LTE = "lte"
    CONTAINS = "contains"
    IN = "in"


class DatasetColumn(BaseModel):
    name: str
    data_type: Optional[str] = None
    nullable: Optional[bool] = None


class DatasetProfile(BaseModel):
    dataset_id: str
    columns: list[DatasetColumn] = Field(default_factory=list)
    row_count: Optional[int] = None
    profile_data: dict[str, Any] = Field(default_factory=dict)


class AgentRequest(BaseModel):
    question: str
    dataset_id: str
    domain: Domain
    dataset_profile: Optional[DatasetProfile] = None
    session_id: Optional[str] = None


class FilterCondition(BaseModel):
    column: str
    operator: FilterOperator
    value: Any

    @model_validator(mode="after")
    def validate_filter(self):
        if not self.column.strip():
            raise ValueError("Filter column cannot be empty.")
        if self.operator == FilterOperator.IN and not isinstance(self.value, list):
            raise ValueError("'in' filter requires a list value.")
        if self.operator == FilterOperator.CONTAINS and isinstance(self.value, (list, dict)):
            raise ValueError("'contains' filter requires a scalar value.")
        return self


class AnalysisPlan(BaseModel):
    intent: Intent
    knowledge_question: Optional[str] = None
    operation: Optional[AnalyticsOperation] = None
    column: Optional[str] = None
    group_by: Optional[str] = None
    date_granularity: Optional[Literal["day", "week", "month", "quarter", "year"]] = None
    filters: list[FilterCondition] = Field(default_factory=list)
    sort_by: Optional[str] = None
    ascending: bool = True
    limit: int = Field(default=100, ge=1, le=1000)
    needs_clarification: bool = False
    clarification_question: Optional[str] = None
    assumptions: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_plan(self):
        if self.needs_clarification:
            if not self.clarification_question or not self.clarification_question.strip():
                raise ValueError("A clarification question is required.")
            return self

        if self.intent == Intent.AGGREGATE:
            if self.operation is None:
                raise ValueError("Aggregate intent requires an operation.")
            if self.operation != AnalyticsOperation.COUNT_ROWS and self.column is None:
                raise ValueError("This operation requires a column.")

        if self.clarification_question is not None:
            raise ValueError(
                "Clarification question supplied without needs_clarification=True."
            )
        return self


class AgentResponse(BaseModel):
    status: Literal["success", "needs_clarification", "error"]
    answer: str
    plan: Optional[AnalysisPlan] = None
    results: Optional[dict[str, Any]] = None
    source_ids: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
