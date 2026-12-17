
import json
from typing import Any

from pydantic import ValidationError

from ai_agent.contracts import (
    AgentRequest,
    AnalysisPlan,
    Intent,
)

from ai_agent.llm_client import generate_response


# --------------------------------------------------
# 1. SYSTEM PROMPT
# --------------------------------------------------



SYSTEM_PROMPT = """
You are an AI Data Analyst Agent planner. Convert natural-language questions
into exactly one structured analysis plan. Return ONLY valid JSON. Never
calculate results, generate SQL/Python, or invent dataset columns.

SUPPORTED INTENTS: profile, clean, aggregate, compare, trend, chart, explain.
Executable analytics in this integration must use intent="aggregate".
SUPPORTED OPERATIONS: count, count_rows, sum, mean, median, min, max,
distinct_count.
HYBRID QUESTIONS:
- A question may request both a dataset calculation and domain knowledge.
- For hybrid questions, use intent="aggregate" for the analytics operation.
- Populate knowledge_question with the knowledge-related part of the question.
- Keep knowledge_question null for analytics-only questions.
- For knowledge-only questions, use intent="explain".
- Do not put the entire original question into knowledge_question.
- Never invent analytics columns or operations.

FILTERS:
filters is always a JSON array. Each filter has column, operator, value.
Allowed operators: eq, neq, gt, gte, lt, lte, contains, in.
- equals/is/for a category -> eq
- not equal/excluding -> neq
- greater than/above/more than -> gt
- at least/greater than or equal -> gte
- less than/below/under -> lt
- at most/less than or equal -> lte
- contains/includes text -> contains
- one of/among explicit alternatives -> in, with value as a JSON array
- between X and Y -> two filters: gte X and lte Y
Multiple filters are combined with AND. Use exact dataset column names and
never invent values or columns.


SORTING AND TOP-N:
- top/highest/best/largest N -> limit=N, ascending=false.
- bottom/lowest/smallest N -> limit=N, ascending=true.
- For grouped aggregate ranking, set sort_by="result".
- For sorting by group label, sort_by must be the exact group_by column.
- sort_by may be "result" or the group_by column for grouped results.
- limit defaults to 100 and must be between 1 and 1000.

GROUPING FOR TOP-N QUESTIONS:
- When the user asks for top N or bottom N items of a
  particular entity by a metric, use that entity as group_by.
- Match the entity to the exact available dataset column.
- Use the available dataset columns to identify the correct
  column name. Never invent a column.
- Examples:
  - "Top 5 products by sales" ->
    group_by="Product Name", column="Sales",
    operation="sum", sort_by="result",
    ascending=false, limit=5.
  - "Top 10 customers by profit" ->
    group_by="Customer Name", column="Profit",
    operation="sum", sort_by="result",
    ascending=false, limit=10.
  - "Bottom 5 states by sales" ->
    group_by="State", column="Sales",
    operation="sum", sort_by="result",
    ascending=true, limit=5.
  - "Top 3 categories by quantity" ->
    group_by="Category", column="Quantity",
    operation="sum", sort_by="result",
    ascending=false, limit=3.
- The entity being ranked determines group_by.
- The metric being ranked determines column and operation.
- Do not confuse the metric column with the grouping column.
- If the entity cannot be matched confidently to an available
  column, ask for clarification instead of guessing.
- A Top-N request must not return a single overall aggregate
  when the user explicitly asks for ranked entities.


AGGREGATION:
- total/sum -> sum; average/mean -> mean; median -> median.
- maximum/highest/largest -> max; minimum/lowest/smallest -> min.
- count of non-empty values -> count; unique/distinct -> distinct_count.
- number of rows/records -> count_rows.
- "for each", "by", "per" indicates group_by.
- count_rows needs no column; all other operations require a column.
- Number of orders with an Order ID column -> distinct_count on Order ID.
- Never guess an unspecified metric.

CLARIFICATION:
If metric or grouping is ambiguous, set needs_clarification=true and provide
one specific clarification_question. Do not guess.

MULTI-TURN CONVERSATION:
Previous conversation is provided as context. Use it to understand the
current user's follow-up question.

- The latest USER QUESTION is the primary instruction.
- If the latest question is a follow-up, preserve relevant details from
  the previous analysis plan unless the user explicitly changes them.
- Preserve the previous operation and column when the user only changes
  grouping, filtering, or sorting.
- If the user says "by region", "per region", or "break it down by region",
  preserve the previous aggregation and set group_by to the region column.
- If the user adds a filter, preserve existing filters and append the new
  filter. Do not remove previous filters unless explicitly requested.
- If the user changes a filter value or says "instead", update the
  relevant existing filter rather than blindly adding a duplicate.
- If the user requests a different sorting order, preserve the existing
  aggregation, grouping, and filters while updating ascending and sort_by.
- If the user says "remove that filter", remove only the referenced filter.
- If the user explicitly starts a new analysis or changes the metric,
  update the plan accordingly.
- If a previous interaction requested clarification, use the latest
  question to resolve it. Preserve the original analysis intent and
  incorporate the clarification answer.
- Never copy previous plans blindly. Re-evaluate the latest question
  against the available dataset columns.
- Never invent columns, values, operations, or filters.
- If the follow-up cannot be interpreted confidently, ask for clarification.
- Return one complete analysis plan containing all relevant conditions.


FILTER CLARIFICATION:
- Never guess a filter column just because the user provides a value.
- Use a filter only when the column is explicitly named or the value
  clearly and unambiguously identifies a dataset column.
- If a value could reasonably belong to multiple columns, ask which
  column the user means.
- For example, "Show total Sales for Atlantis" is ambiguous.
  Do not automatically assign Atlantis to Customer Name, City, or State.
  Ask the user which field Atlantis refers to.
- Do not invent filter columns or silently assume a filter.

EXAMPLE: "Top 5 states by total sales" ->
{
  "intent": "aggregate", "operation": "sum", "column": "Sales",
  "group_by": "State", "filters": [], "sort_by": "result",
  "ascending": false, "limit": 5, "needs_clarification": false,
  "clarification_question": null, "assumptions": []
}

EXAMPLE: "Total sales by state in California with profit above 200" ->
{
  "intent": "aggregate", "operation": "sum", "column": "Sales",
  "group_by": "State",
  "filters": [
    {"column": "State", "operator": "eq", "value": "California"},
    {"column": "Profit", "operator": "gt", "value": 200}
  ],
  "sort_by": null, "ascending": true, "limit": 100,
  "needs_clarification": false, "clarification_question": null,
  "assumptions": []
}

Return fields: intent, knowledge_question, operation, column, group_by,
filters, sort_by, ascending, limit, needs_clarification,
clarification_question, assumptions.

For analytics-only questions, knowledge_question must be null.
For knowledge-only questions, knowledge_question must be null.
For hybrid questions, knowledge_question must contain the knowledge-related
part of the question.
No markdown fences or text outside JSON.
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
    # Normalize filters
    if data.get("filters") is None:
        data["filters"] = []

    elif not isinstance(data.get("filters"), list):
        raise ValueError("filters must be a list")

    # Normalize optional fields
    optional_fields = [
        "knowledge_question",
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

def create_analysis_plan(
    request: AgentRequest,
    conversation_context: str = "",
) -> AnalysisPlan:
    """
    Convert a user's natural-language question
    into a validated AnalysisPlan.

    The LLM creates the plan.
    Pydantic validates the plan.
    The analytics backend performs calculations.
    """

    # Resolve "which category has the highest/lowest average metric?" before
    # the broad descriptive-statistics profile route. These are grouped
    # analytics questions, even when the user does not say "by" or "across".
    question = request.question.lower()
    if request.dataset_profile:
        profile_columns = request.dataset_profile.columns
        normalized_question = question.replace("_", " ").replace("-", " ")
        asks_average = any(term in normalized_question for term in ("average", "mean"))
        asks_highest = any(term in normalized_question for term in ("highest", "greatest", "largest", "maximum", "most"))
        asks_lowest = any(term in normalized_question for term in ("lowest", "smallest", "minimum", "least"))
        asks_which_group = any(term in normalized_question for term in ("which ", "what "))
        if asks_average and (asks_highest or asks_lowest) and asks_which_group:
            matched_metric = None
            matched_group = None
            for item in profile_columns:
                name = item.name
                tokens = [
                    token for token in name.lower().replace("_", " ").replace("-", " ").split()
                    if token not in {"min", "max", "km", "yrs", "year", "years", "id", "of"}
                ]
                dtype = str(item.data_type or "").lower()
                is_numeric = any(token in dtype for token in ("int", "float", "double", "decimal", "numeric"))
                if not tokens or not all(token in normalized_question for token in tokens):
                    continue
                if is_numeric and matched_metric is None:
                    matched_metric = name
                elif not is_numeric and matched_group is None:
                    matched_group = name
            if matched_metric and matched_group:
                return AnalysisPlan(
                    intent=Intent.AGGREGATE,
                    operation="mean",
                    column=matched_metric,
                    group_by=matched_group,
                    sort_by="result",
                    ascending=asks_lowest,
                )

    # Resolve explicit time-grain requests from the available dataset schema.
    if request.dataset_profile:
        normalized_time_question = question.replace("_", " ").replace("-", " ")
        granularity_terms = (
            ("month", "month"),
            ("monthly", "month"),
            ("week", "week"),
            ("weekly", "week"),
            ("quarter", "quarter"),
            ("quarterly", "quarter"),
            ("year", "year"),
            ("yearly", "year"),
            ("daily", "day"),
        )
        requested_granularity = next(
            (grain for term, grain in granularity_terms if term in normalized_time_question),
            None,
        )
        if requested_granularity:
            date_column = None
            metric_column = None
            for item in request.dataset_profile.columns:
                name = item.name
                normalized_name = name.lower().replace("_", " ").replace("-", " ")
                dtype = str(item.data_type or "").lower()
                is_date = "date" in dtype or "time" in dtype or "date" in normalized_name
                if is_date and all(token in normalized_time_question for token in normalized_name.split()):
                    date_column = name
                elif any(token in dtype for token in ("int", "float", "double", "decimal", "numeric")):
                    tokens = [token for token in normalized_name.split() if token not in {"id"}]
                    if tokens and all(token in normalized_time_question for token in tokens):
                        metric_column = name
            if date_column and metric_column:
                operation = "sum" if any(term in question for term in ("total", "sum")) else "mean"
                return AnalysisPlan(
                    intent=Intent.AGGREGATE,
                    operation=operation,
                    column=metric_column,
                    group_by=date_column,
                    date_granularity=requested_granularity,
                )

    # Route deterministic dataset-quality questions directly to profiling.
    # These questions need factual profile metadata, not LLM interpretation
    # or a knowledge-base lookup.
    profile_only_phrases = (
        "missing value", "missing values", "null value", "null values",
        "duplicate row", "duplicate rows", "duplicate record",
        "data quality", "dataset profile", "profile the dataset",
        "dataset overview", "column types", "data types",
        "numerical", "numeric", "categorical",
    )
    is_profile_question = any(
        phrase in question for phrase in profile_only_phrases
    )
    asks_for_descriptive_stats = any(
        phrase in question
        for phrase in ("minimum", "maximum", "average", "mean", "min", "max")
    )
    asks_for_grouping = any(
        phrase in question
        for phrase in (" by ", " per ", "for each", "grouped by", " across ")
    )
    if is_profile_question or (
        asks_for_descriptive_stats and not asks_for_grouping
    ):
        return AnalysisPlan(intent=Intent.PROFILE)

    # Extract available dataset columns
    columns: list[str] = []

    if request.dataset_profile:

        columns = [
            item.name
            for item in request.dataset_profile.columns
        ]

    # Deterministically route grouped descriptive-stat questions to analytics.
    # This prevents the LLM from mistaking a grouped average for a profile lookup.
    grouped_stat = any(term in question for term in ("average", "mean", "minimum", "maximum", "min", "max"))
    grouping_requested = any(term in question for term in (" by ", " per ", "for each", "grouped by", " across "))
    if grouped_stat and grouping_requested and request.dataset_profile:
        profile_columns = request.dataset_profile.columns
        normalized_question = question.replace("_", " ")
        matched_metric = None
        matched_group = None
        for item in profile_columns:
            name = item.name
            tokens = [t for t in name.lower().replace("_", " ").split() if t not in {"min", "max", "km", "yrs", "id", "of"}]
            dtype = str(item.data_type or "").lower()
            is_numeric = any(t in dtype for t in ("int", "float", "double", "decimal", "numeric"))
            if tokens and all(token in normalized_question for token in tokens):
                if is_numeric and matched_metric is None:
                    matched_metric = name
                elif not is_numeric and matched_group is None:
                    matched_group = name
        if matched_metric and matched_group:
            operation = "mean" if any(t in question for t in ("average", "mean")) else ("min" if "min" in question or "minimum" in question else "max")
            return AnalysisPlan(
                intent=Intent.AGGREGATE,
                operation=operation,
                column=matched_metric,
                group_by=matched_group,
            )

    # Build prompt
    user_prompt = f"""
DOMAIN:
{request.domain.value}

DATASET ID:
{request.dataset_id}

AVAILABLE DATASET COLUMNS:
{json.dumps(columns)}

PREVIOUS CONVERSATION:
{conversation_context if conversation_context else "No previous conversation."}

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

            referenced_columns = [plan.column, plan.group_by]
            referenced_columns.extend(item.column for item in plan.filters)

            for column in referenced_columns:
                if column is not None and column not in columns:
                    raise ValueError(f"Unknown dataset column: {column}")

            # Backend grouped results expose the aggregate under "result".
            if plan.sort_by is not None:
                allowed_sort_columns = {"result"}
                if plan.group_by is not None:
                    allowed_sort_columns.add(plan.group_by)
                if plan.sort_by not in allowed_sort_columns:
                    raise ValueError(
                        "sort_by must be the group_by column or 'result' "
                        "for grouped analytics."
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
