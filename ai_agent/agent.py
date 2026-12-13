
from ai_agent.contracts import (
    AgentRequest,
    AgentResponse,
    Intent,
)

from ai_agent.planner import create_analysis_plan
from ai_agent.analytics_client import (
    execute_analytics_request,
    fetch_dataset_profile,
)

from ai_agent.conversation_memory import (
    ConversationMemory,
    ConversationTurn,
)


# --------------------------------------------------
# 0. CONVERSATION MEMORY
# --------------------------------------------------

# Shared conversation memory for the running agent
conversation_memory = ConversationMemory()


def _save_conversation_turn(
    request: AgentRequest,
    plan,
    answer: str,
    status: str,
) -> None:
    """Save an interaction when a session ID is available."""

    if not request.session_id:
        return

    conversation_memory.add_turn(
        session_id=request.session_id,
        dataset_id=request.dataset_id,
        turn=ConversationTurn(
            question=request.question,
            plan=plan,
            answer=answer,
            status=status,
        ),
    )


# --------------------------------------------------
# 1. ANSWER GENERATION
# --------------------------------------------------

def _format_value(value):
    """Format numbers cleanly without unnecessary decimal places."""

    if isinstance(value, bool):
        return str(value)

    if isinstance(value, int):
        return f"{value:,}"

    if isinstance(value, float):
        if value.is_integer():
            return f"{int(value):,}"
        return f"{value:,.2f}"

    return str(value)


def generate_answer(plan, results: dict) -> str:
    """Generate a natural-language answer using backend results."""

    operation = plan.operation.value
    column = plan.column
    group_by = plan.group_by

    # GROUPED RESULTS
    grouped_results = results.get("results")

    if isinstance(grouped_results, list):

        if not grouped_results:
            return "No grouped results were returned."

        valid_rows = [
            row for row in grouped_results
            if isinstance(row, dict)
        ]

        if not valid_rows:
            return "Analytics completed successfully."

        operation_name = {
            "sum": "total",
            "mean": "average",
            "median": "median",
            "max": "maximum",
            "min": "minimum",
            "count": "count",
            "distinct_count": "distinct count",
        }.get(operation, operation)

        answer = (
            f"{operation_name.title()} {column} by {group_by}:\n"
        )

        display_limit = 10

        for row in valid_rows[:display_limit]:
            category = row.get(group_by, "Unknown")
            value = row.get("result")

            answer += (
                f"- {category}: {_format_value(value)}\n"
            )

        remaining = len(valid_rows) - display_limit

        if remaining > 0:
            answer += (
                f"\n...and {remaining} more groups "
                f"(total: {len(valid_rows)})."
            )

        numeric_rows = [
            row for row in valid_rows
            if isinstance(row.get("result"), (int, float))
            and not isinstance(row.get("result"), bool)
        ]

        if len(numeric_rows) > 1:

            if plan.ascending:
                extreme_row = min(
                    numeric_rows,
                    key=lambda row: row["result"],
                )
                label = "lowest"
            else:
                extreme_row = max(
                    numeric_rows,
                    key=lambda row: row["result"],
                )
                label = "highest"

            answer += (
                f"\n\nThe {label} result is "
                f"{extreme_row.get(group_by, 'Unknown')} "
                f"at {_format_value(extreme_row['result'])}."
            )

        return answer.strip()

    # SINGLE AGGREGATION RESULT

    value = results.get("result")

    if value is None:
        return "The backend returned no numeric result."

    formatted_value = _format_value(value)

    descriptions = {
        "sum": f"The total {column} is {formatted_value}.",
        "mean": f"The average {column} is {formatted_value}.",
        "median": f"The median {column} is {formatted_value}.",
        "max": f"The maximum {column} is {formatted_value}.",
        "min": f"The minimum {column} is {formatted_value}.",
        "count": f"The count of {column} is {formatted_value}.",
        "count_rows": f"The total number of rows is {formatted_value}.",
        "distinct_count": (
            f"The number of distinct values in {column} "
            f"is {formatted_value}."
        ),
    }

    return descriptions.get(
        operation,
        f"Analytics completed. Result: {formatted_value}.",
    )


# --------------------------------------------------
# 2. MAIN AGENT ORCHESTRATOR
# --------------------------------------------------

def process_request(request: AgentRequest) -> AgentResponse:
    """Coordinate the AI Data Analyst Agent."""

    # STEP 1: Obtain dataset schema

    try:
        if request.dataset_profile is None:
            dataset_profile = fetch_dataset_profile(
                request.dataset_id
            )

            request = request.model_copy(
                update={"dataset_profile": dataset_profile}
            )

    except Exception as error:
        return AgentResponse(
            status="error",
            answer=f"Unable to fetch dataset profile: {error}",
            plan=None,
            results=None,
            warnings=[],
        )

    # STEP 2: Retrieve previous conversation context

    conversation_context = ""

    if request.session_id:
        conversation_context = conversation_memory.get_context(
            session_id=request.session_id,
            dataset_id=request.dataset_id,
        )

    # STEP 3: Generate analysis plan

    try:
        if conversation_context:
            plan = create_analysis_plan(
                request,
                conversation_context=conversation_context,
            )
        else:
            plan = create_analysis_plan(request)

    except Exception as error:
        return AgentResponse(
            status="error",
            answer=f"Unable to create analysis plan: {error}",
            plan=None,
            results=None,
            warnings=[],
        )

    # STEP 4: Handle clarification

    if plan.needs_clarification:

        clarification_answer = (
            plan.clarification_question or ""
        )

        _save_conversation_turn(
            request=request,
            plan=plan,
            answer=clarification_answer,
            status="needs_clarification",
        )

        return AgentResponse(
            status="needs_clarification",
            answer=plan.clarification_question,
            plan=plan,
            results=None,
            warnings=[
                "Analytics execution was stopped because "
                "clarification is required."
            ],
        )

    # STEP 5: Check supported intent

    if plan.intent != Intent.AGGREGATE:
        return AgentResponse(
            status="error",
            answer=(
                f"The '{plan.intent.value}' intent has been "
                "planned but is not yet supported by the "
                "analytics execution integration."
            ),
            plan=plan,
            results=None,
            warnings=[
                "Currently, only aggregate plans can be "
                "sent to the analytics backend."
            ],
        )

    # STEP 6: Execute backend analytics

    try:
        results = execute_analytics_request(
            dataset_id=request.dataset_id,
            plan=plan,
        )

        # STEP 7: Handle empty results

        filtered_rows = results.get("filtered_rows")

        if filtered_rows == 0:

            answer = (
                "No records matched the requested filters. "
                "Try changing or removing the filters."
            )

            _save_conversation_turn(
                request=request,
                plan=plan,
                answer=answer,
                status="success",
            )

            return AgentResponse(
                status="success",
                answer=answer,
                plan=plan,
                results=results,
                warnings=[
                    "The analytics query returned no matching rows."
                ],
            )

        # STEP 8: Generate natural-language answer

        answer = generate_answer(plan, results)

        # STEP 9: Save successful interaction

        _save_conversation_turn(
            request=request,
            plan=plan,
            answer=answer,
            status="success",
        )

        return AgentResponse(
            status="success",
            answer=answer,
            plan=plan,
            results=results,
            warnings=[],
        )

    except Exception as error:
        return AgentResponse(
            status="error",
            answer=f"Analytics execution failed: {error}",
            plan=plan,
            results=None,
            warnings=[],
        )
