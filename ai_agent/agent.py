
from ai_agent.contracts import (
    AgentRequest,
    AgentResponse,
    Intent,
)
from ai_agent.planner import create_analysis_plan
from ai_agent.analytics_client import execute_analytics_request


# --------------------------------------------------
# 1. MAIN AGENT ORCHESTRATOR
# --------------------------------------------------

def process_request(request: AgentRequest) -> AgentResponse:
    """
    Coordinate the AI Data Analyst Agent.

    Flow:
    1. Generate a structured analysis plan.
    2. Stop if clarification is required.
    3. Check whether the intent is supported.
    4. Execute aggregation through the backend HTTP API.
    5. Return the backend results.
    """

    # ------------------------------------------
    # STEP 1: Generate analysis plan
    # ------------------------------------------

    try:
        plan = create_analysis_plan(request)

    except Exception as error:
        return AgentResponse(
            status="error",
            answer=f"Unable to create analysis plan: {error}",
            plan=None,
            results=None,
            warnings=[],
        )

    # ------------------------------------------
    # STEP 2: Stop if clarification is required
    # ------------------------------------------

    if plan.needs_clarification:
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

    # ------------------------------------------
    # STEP 3: Check supported intent
    # ------------------------------------------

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

    # ------------------------------------------
    # STEP 4: Execute through backend HTTP API
    # ------------------------------------------

    try:
        results = execute_analytics_request(
            dataset_id=request.dataset_id,
            plan=plan,
        )

        return AgentResponse(
            status="success",
            answer="Analytics completed successfully.",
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
