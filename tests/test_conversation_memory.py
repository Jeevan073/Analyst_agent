
from ai_agent.conversation_memory import (
    ConversationMemory,
    ConversationTurn,
)


def test_memory_creates_new_session():
    memory = ConversationMemory()

    session = memory.get_session("session_1", "sales_001")

    assert session.session_id == "session_1"
    assert session.dataset_id == "sales_001"
    assert session.turns == []


def test_memory_stores_and_retrieves_turns():
    memory = ConversationMemory()

    turn = ConversationTurn(
        question="Show total sales.",
        answer="Total sales are 250000.",
        status="success",
    )

    memory.add_turn("session_1", "sales_001", turn)

    session = memory.get_session("session_1", "sales_001")

    assert len(session.turns) == 1
    assert session.turns[0].question == "Show total sales."
    assert session.turns[0].answer == "Total sales are 250000."


def test_memory_keeps_sessions_separate():
    memory = ConversationMemory()

    turn = ConversationTurn(
        question="Show total sales.",
        answer="250000",
        status="success",
    )

    memory.add_turn("session_1", "sales_001", turn)

    session_2 = memory.get_session("session_2", "sales_001")

    assert session_2.turns == []


def test_memory_resets_when_dataset_changes():
    memory = ConversationMemory()

    turn = ConversationTurn(
        question="Show total sales.",
        answer="250000",
        status="success",
    )

    memory.add_turn("session_1", "sales_001", turn)

    new_session = memory.get_session("session_1", "finance_001")

    assert new_session.dataset_id == "finance_001"
    assert new_session.turns == []


def test_memory_clears_session():
    memory = ConversationMemory()

    turn = ConversationTurn(
        question="Show total sales.",
        answer="250000",
        status="success",
    )

    memory.add_turn("session_1", "sales_001", turn)
    memory.clear_session("session_1")

    session = memory.get_session("session_1", "sales_001")

    assert session.turns == []

def test_memory_returns_previous_conversation_context():
    memory = ConversationMemory()

    turn = ConversationTurn(
        question="Show total sales by region.",
        answer="West has the highest sales.",
        status="success",
    )

    memory.add_turn("session_1", "sales_001", turn)

    context = memory.get_context("session_1", "sales_001")

    assert "Show total sales by region." in context
    assert "West has the highest sales." in context
    assert "success" in context


def test_memory_returns_empty_context_for_new_session():
    memory = ConversationMemory()

    context = memory.get_context("session_1", "sales_001")

    assert context == ""
