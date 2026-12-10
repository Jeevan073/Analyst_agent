
import json
from typing import Any

from pydantic import ValidationError

from ai_agent.contracts import (
    AgentRequest,
    AnalysisPlan,
)

from ai_agent.llm_client import generate_response


# --------------------------------------------------
# 1. SYSTEM PROMPT
# --------------------------------------------------



SYSTEM_PROMPT = """
You are an AI Data Analyst Agent planner.

Convert natural-language questions into structured
analysis plans.

STRICT RULES:

1. Return ONLY one valid JSON object.
2. Never calculate analytics results.
3. Never generate Python or SQL.
4. Never invent dataset column names.
5. Use only supported operations:
   count, count_rows, sum, mean, median,
   min, max, distinct_count.
6. Medical analytics must remain descriptive
   and operational.

SUPPORTED INTENTS:

profile
clean
aggregate
compare
trend
chart
explain

IMPORTANT CLARIFICATION RULES:

1. Detect ambiguity in the user's question.
2. Never guess an unspecified metric.
3. Never invent a column or metric.
4. If the requested metric is unclear,
   set needs_clarification = true.
5. Provide one specific clarification_question.
6. When clarification is required, operation,
   column and group_by may be null.
7. Do not create an executable aggregation plan
   when clarification is required.
8. If the question is sufficiently clear,
   needs_clarification = false.
9. Do not request clarification unnecessarily.

EXAMPLES:

Question:
"What is the total sales amount for each region?"

Return:
{
  "intent": "aggregate",
  "operation": "sum",
  "column": "sales_amount",
  "group_by": "region",
  "filters": [],
  "sort_by": null,
  "ascending": true,
  "limit": 100,
  "needs_clarification": false,
  "clarification_question": null,
  "assumptions": []
}

Question:
"Which region performs best?"

Return:
{
  "intent": "aggregate",
  "operation": null,
  "column": null,
  "group_by": "region",
  "filters": [],
  "sort_by": null,
  "ascending": true,
  "limit": 100,
  "needs_clarification": true,
  "clarification_question": "Should performance be measured by total sales, profit, or number of orders?",
  "assumptions": []
}

AGGREGATION RULES:

- "total" means sum.
- "average" means mean.
- "for each" indicates group_by.
- count_rows does not require a column.
- Other aggregation operations require a column.

JSON FIELD RULES:

- group_by: string or null
- ascending: boolean
- limit: integer between 1 and 1000
- filters: list
- assumptions: list of strings
- needs_clarification: boolean
- clarification_question: string or null

Return these fields:
intent, operation, column, group_by, filters,
sort_by, ascending, limit, needs_clarification,
clarification_question, assumptions.

Never return explanatory text outside the JSON object.

OPERATION SELECTION RULES:

- "total", "sum", or "combined amount" means sum.
- "average" or "mean" means mean.
- "median" or "middle value" means median.
- "maximum", "highest", or "largest" means max.
- "minimum", "lowest", or "smallest" means min.
- "count" or "number of non-empty values" means count.
- "unique", "distinct", or "number of unique values" means distinct_count.
- "number of rows", "number of records", or "total records" means count_rows.

IMPORTANT COUNT RULES:

- count_rows counts dataset records and does not require a column.
- count counts non-null values in the specified column.
- distinct_count counts unique values in the specified column.
- If the user asks for the number of orders and an Order ID column exists, use distinct_count on Order ID.
- Never use count_rows as a substitute for counting unique orders.
- Never guess a metric or column when the user's question is ambiguous.
- Numeric operations are sum, mean, median, min, and max.
- Use the exact column names supplied in the dataset profile.
"""




# --------------------------------------------------
# 2. NORMALIZE LLM OUTPUT
# --------------------------------------------------

def normalize_plan_data(data: dict[str, Any]) -> dict[str, Any]:
    """
    Normalize harmless formatting differences
    in the LLM-generated JSON.

    This function does not approve unsupported
    operations or invent dataset columns.
    """

    if not isinstance(data, dict):
        raise ValueError("Analysis plan must be a JSON object.")

    data = data.copy()

    # Normalize intent when the model describes the task
    # instead of returning the required enum value.

    allowed_intents = {
        "profile",
        "clean",
        "aggregate",
        "compare",
        "trend",
        "chart",
        "explain",
    }

    intent = data.get("intent")

    if isinstance(intent, str):
        intent = intent.strip().lower()

        if intent not in allowed_intents:

            operation = data.get("operation")
            group_by = data.get("group_by")

            # Only infer aggregation when the model
            # has also supplied a supported operation.
            if (
                operation in {
                    "count",
                    "count_rows",
                    "sum",
                    "mean",
                    "median",
                    "min",
                    "max",
                    "distinct_count",
                }
                and (
                    group_by is not None
                    or any(
                        word in intent
                        for word in [
                            "total",
                            "sum",
                            "average",
                            "mean",
                            "count",
                            "aggregate",
                            "aggregation",
                        ]
                    )
                )
            ):
                data["intent"] = "aggregate"
            else:
                raise ValueError(
                    f"Unsupported or unclear intent: {intent}"
                )
        else:
            data["intent"] = intent


    # Normalize group_by
    group_by = data.get("group_by")

    if isinstance(group_by, list):

        if len(group_by) == 1:
            data["group_by"] = group_by[0]

        elif len(group_by) == 0:
            data["group_by"] = None

        else:
            raise ValueError(
                "Multiple group_by columns are unsupported. "
                "The backend accepts one group column."
            )

    # Restore default sorting
    if data.get("ascending") is None:
        data["ascending"] = True

    # Restore default result limit
    if data.get("limit") is None:
        data["limit"] = 100

    # Normalize assumptions
    assumptions = data.get("assumptions")

    if isinstance(assumptions, str):
        data["assumptions"] = [assumptions]

    elif assumptions is None:
        data["assumptions"] = []

    # Normalize filters
    if data.get("filters") is None:
        data["filters"] = []

    # Normalize optional fields
    optional_fields = [
        "operation",
        "column",
        "group_by",
        "sort_by",
        "clarification_question",
    ]

    for field in optional_fields:
        if field not in data:
            data[field] = None

    return data


# --------------------------------------------------
# 3. CREATE ANALYSIS PLAN
# --------------------------------------------------

def create_analysis_plan(request: AgentRequest) -> AnalysisPlan:
    """
    Convert a user's natural-language question
    into a validated AnalysisPlan.

    The LLM creates the plan.
    Pydantic validates the plan.
    The analytics backend performs calculations.
    """

    # Extract available dataset columns
    columns: list[str] = []

    if request.dataset_profile:

        columns = [
            item.name
            for item in request.dataset_profile.columns
        ]

    # Build prompt
    user_prompt = f"""
DOMAIN:
{request.domain.value}

DATASET ID:
{request.dataset_id}

AVAILABLE DATASET COLUMNS:
{json.dumps(columns)}

USER QUESTION:
{request.question}

Generate a structured analysis plan.

Return ONLY valid JSON.
"""

    try:

        # Generate response using local Ollama model
        response = generate_response(
            prompt=user_prompt,
            system_prompt=SYSTEM_PROMPT
        )

        if not response or not response.strip():
            raise ValueError(
                "The LLM returned an empty response."
            )

        # Parse JSON
        plan_data: dict[str, Any] = json.loads(response)

        # Normalize harmless formatting variations
        plan_data = normalize_plan_data(plan_data)

        # Validate using Pydantic
        plan = AnalysisPlan.model_validate(plan_data)

        # Validate referenced dataset columns
        if columns:

            referenced_columns = [
                plan.column,
                plan.group_by,
                plan.sort_by,
            ]

            referenced_columns.extend(
                item.column for item in plan.filters
            )

            for column in referenced_columns:

                if column is not None and column not in columns:

                    raise ValueError(
                        f"Unknown dataset column: {column}"
                    )

        return plan

    except json.JSONDecodeError as error:

        raise ValueError(
            "The LLM returned invalid JSON."
        ) from error

    except ValidationError as error:

        raise ValueError(
            f"Invalid analysis plan: {error}"
        ) from error

    except Exception as error:

        if isinstance(error, ValueError):
            raise

        raise RuntimeError(
            f"Analysis planning failed: {error}"
        ) from error
