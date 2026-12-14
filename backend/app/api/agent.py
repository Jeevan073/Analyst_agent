
from fastapi import APIRouter, HTTPException

from ai_agent.agent import process_request
from ai_agent.contracts import AgentRequest, AgentResponse


router = APIRouter(
    prefix="/api/agent",
    tags=["AI Agent"],
)


@router.post("/analyze", response_model=AgentResponse)
def analyze_with_agent(request: AgentRequest):
    try:
        return process_request(request)

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Agent processing failed: {error}",
        ) from error
