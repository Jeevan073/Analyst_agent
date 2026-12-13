
from typing import Optional

from pydantic import BaseModel, Field

from ai_agent.contracts import AnalysisPlan


class ConversationTurn(BaseModel):
    """One completed or clarified conversation turn."""

    question: str
    plan: Optional[AnalysisPlan] = None
    answer: str
    status: str


class ConversationSession(BaseModel):
    """Conversation history belonging to one session."""

    session_id: str
    dataset_id: str
    turns: list[ConversationTurn] = Field(default_factory=list)


class ConversationMemory:
    """Simple in-memory conversation storage."""

    def __init__(self):
        self._sessions: dict[str, ConversationSession] = {}

    def get_session(
        self,
        session_id: str,
        dataset_id: str,
    ) -> ConversationSession:

        session = self._sessions.get(session_id)

        if session is None or session.dataset_id != dataset_id:
            session = ConversationSession(
                session_id=session_id,
                dataset_id=dataset_id,
            )
            self._sessions[session_id] = session

        return session

    def add_turn(
        self,
        session_id: str,
        dataset_id: str,
        turn: ConversationTurn,
    ) -> None:

        session = self.get_session(session_id, dataset_id)
        session.turns.append(turn)
	
    def get_context(
        self,
        session_id: str,
        dataset_id: str,
        max_turns: int = 5,
    ) -> str:
        """Return recent conversation history for the planner."""

        session = self.get_session(session_id, dataset_id)

        recent_turns = session.turns[-max_turns:]

        if not recent_turns:
            return ""

        context = []

        for index, turn in enumerate(recent_turns, start=1):
            context.append(
                f"Previous interaction {index}:\n"
                f"User question: {turn.question}\n"
                f"Analysis plan: "
                f"{turn.plan.model_dump_json() if turn.plan else 'None'}\n"
                f"Agent answer: {turn.answer}\n"
                f"Status: {turn.status}"
            )

        return "\n\n".join(context)


    def clear_session(self, session_id: str) -> None:
        self._sessions.pop(session_id, None)
