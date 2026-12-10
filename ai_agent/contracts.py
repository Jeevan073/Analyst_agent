
from enum import Enum
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field, model_validator


# --------------------------------------------------
# 1. Supported business domains
# --------------------------------------------------

class Domain(str, Enum):
    SALES = "sales"
    FINANCE = "finance"
    ENTERPRISE = "enterprise"
    MEDICAL = "medical"


# --------------------------------------------------
# 2. Supported user intents
# --------------------------------------------------

class Intent(str, Enum):
    PROFILE = "profile"
    CLEAN = "clean"
    AGGREGATE = "aggregate"
    COMPARE = "compare"
    TREND = "trend"
    CHART = "chart"
    EXPLAIN = "explain"


# --------------------------------------------------
# 3. Analytics operations supported by backend
# --------------------------------------------------

class AnalyticsOperation(str, Enum):
    COUNT = "count"
    COUNT_ROWS = "count_rows"
    SUM = "sum"
    MEAN = "mean"
    MEDIAN = "median"
    MIN = "min"
    MAX = "max"
    DISTINCT_COUNT = "distinct_count"


# --------------------------------------------------
# 4. Supported filter operators
# --------------------------------------------------

class FilterOperator(str, Enum):
    EQ = "eq"
    NEQ = "neq"
    GT = "gt"
    GTE = "gte"
    LT = "lt"
    LTE = "lte"
    CONTAINS = "contains"
    IN = "in"


# --------------------------------------------------
# 5. Dataset column information
# --------------------------------------------------

class DatasetColumn(BaseModel):
    name: str
    data_type: Optional[str] = None
    nullable: Optional[bool] = None


class DatasetProfile(BaseModel):
    dataset_id: str
    columns: list[DatasetColumn] = Field(default_factory=list)
    row_count: Optional[int] = None


# --------------------------------------------------
# 6. Agent request
# --------------------------------------------------

class AgentRequest(BaseModel):
    question: str
    dataset_id: str
    domain: Domain
    dataset_profile: Optional[DatasetProfile] = None


# --------------------------------------------------
# 7. Analytics filter
# --------------------------------------------------

class FilterCondition(BaseModel):
    column: str
    operator: FilterOperator
    value: Any


# --------------------------------------------------
# 8. Structured analysis plan
# --------------------------------------------------


# --------------------------------------------------
# 8. Structured analysis plan
# --------------------------------------------------

class AnalysisPlan(BaseModel):
    intent: Intent

    operation: Optional[AnalyticsOperation] = None
    column: Optional[str] = None
    group_by: Optional[str] = None

    filters: list[FilterCondition] = Field(default_factory=list)

    sort_by: Optional[str] = None
    ascending: bool = True

    limit: int = Field(default=100, ge=1, le=1000)

    needs_clarification: bool = False
    clarification_question: Optional[str] = None

    assumptions: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_plan(self):

        # ------------------------------------------
        # 1. Validate clarification requests
        # ------------------------------------------

        if self.needs_clarification:

            if (
                self.clarification_question is None
                or not self.clarification_question.strip()
            ):
                raise ValueError(
                    "A clarification question is required."
                )

            # An incomplete aggregation is acceptable
            # when the agent explicitly requests clarification.
            return self

        # ------------------------------------------
        # 2. Normal aggregation validation
        # ------------------------------------------

        if self.intent == Intent.AGGREGATE:

            if self.operation is None:
                raise ValueError(
                    "Aggregate intent requires an operation."
                )

            if (
                self.operation != AnalyticsOperation.COUNT_ROWS
                and self.column is None
            ):
                raise ValueError(
                    "This operation requires a column."
                )

        # ------------------------------------------
        # 3. Reject unnecessary clarification text
        # ------------------------------------------

        if self.clarification_question is not None:
            raise ValueError(
                "Clarification question supplied without "
                "needs_clarification=True."
            )

        return self



# --------------------------------------------------
# 9. Agent response
# --------------------------------------------------

class AgentResponse(BaseModel):
    status: Literal[
        "success",
        "needs_clarification",
        "error"
    ]

    answer: str

    plan: Optional[AnalysisPlan] = None

    results: Optional[dict[str, Any]] = None

    source_ids: list[str] = Field(default_factory=list)

    warnings: list[str] = Field(default_factory=list)
