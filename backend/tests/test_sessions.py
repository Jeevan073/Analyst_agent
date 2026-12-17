
from unittest.mock import MagicMock, patch

import pytest
from fastapi import HTTPException

from app.api.sessions import (
    initialize_sessions_table,
    create_session,
    save_message,
    get_session_history,
    list_sessions,
    CreateSessionRequest,
    SaveMessageRequest,
)


def test_initialize_sessions_table():
    connection = MagicMock()

    with patch("app.api.sessions.get_connection", return_value=connection):
        initialize_sessions_table()

    assert connection.cursor.return_value.execute.call_count == 2
    connection.commit.assert_called_once()
    connection.close.assert_called_once()


def test_create_session():
    connection = MagicMock()
    request = CreateSessionRequest(
        title="Sales Analysis",
        dataset_id="dataset_123",
    )

    with patch("app.api.sessions.get_connection", return_value=connection):
        result = create_session(request)

    assert result["message"] == "Session created successfully"
    assert result["title"] == "Sales Analysis"
    assert result["dataset_id"] == "dataset_123"
    assert result["session_id"].startswith("sess_")

    connection.cursor.return_value.execute.assert_called_once()
    connection.commit.assert_called_once()
    connection.close.assert_called_once()


def test_save_message_success():
    connection = MagicMock()
    connection.cursor.return_value.fetchone.return_value = ("sess_123",)

    request = SaveMessageRequest(
        role="user",
        content="Show total sales",
    )

    with patch("app.api.sessions.get_connection", return_value=connection):
        result = save_message("sess_123", request)

    assert result["message"] == "Message saved successfully"
    assert result["session_id"] == "sess_123"
    assert result["role"] == "user"
    assert result["message_id"].startswith("msg_")

    assert connection.cursor.return_value.execute.call_count == 2
    connection.commit.assert_called_once()
    connection.close.assert_called_once()


def test_save_message_invalid_role():
    request = SaveMessageRequest(
        role="admin",
        content="Invalid role test",
    )

    with patch("app.api.sessions.get_connection") as mock_connection:
        with pytest.raises(HTTPException) as exc:
            save_message("sess_123", request)

    assert exc.value.status_code == 400
    mock_connection.assert_not_called()


def test_save_message_session_not_found():
    connection = MagicMock()
    connection.cursor.return_value.fetchone.return_value = None

    request = SaveMessageRequest(
        role="user",
        content="Hello",
    )

    with patch("app.api.sessions.get_connection", return_value=connection):
        with pytest.raises(HTTPException) as exc:
            save_message("missing_session", request)

    assert exc.value.status_code == 404
    connection.rollback.assert_called_once()
    connection.close.assert_called_once()


def test_get_session_history():
    connection = MagicMock()
    cursor = connection.cursor.return_value

    session_row = ("sess_123", "Sales Analysis", "dataset_123", None)
    message_rows = [
        ("msg_1", "user", "Show sales", None),
        ("msg_2", "assistant", "Sales are 5000", None),
    ]

    def execute_side_effect(query, params=None):
        if "FROM sessions" in query:
            cursor.description = [
                ("session_id",),
                ("title",),
                ("dataset_id",),
                ("created_at",),
            ]
        else:
            cursor.description = [
                ("message_id",),
                ("role",),
                ("content",),
                ("created_at",),
            ]

    cursor.execute.side_effect = execute_side_effect
    cursor.fetchone.return_value = session_row
    cursor.fetchall.return_value = message_rows

    with patch("app.api.sessions.get_connection", return_value=connection):
        result = get_session_history("sess_123")

    assert result["session"]["session_id"] == "sess_123"
    assert result["session"]["title"] == "Sales Analysis"
    assert result["message_count"] == 2
    assert len(result["messages"]) == 2
    assert result["messages"][0]["role"] == "user"
    assert result["messages"][1]["role"] == "assistant"

    connection.close.assert_called_once()


def test_get_session_history_not_found():
    connection = MagicMock()
    connection.cursor.return_value.fetchone.return_value = None

    with patch("app.api.sessions.get_connection", return_value=connection):
        with pytest.raises(HTTPException) as exc:
            get_session_history("missing_session")

    assert exc.value.status_code == 404
    connection.close.assert_called_once()


def test_list_sessions():
    connection = MagicMock()
    cursor = connection.cursor.return_value

    cursor.description = [
        ("session_id",),
        ("title",),
        ("dataset_id",),
        ("created_at",),
        ("message_count",),
    ]

    cursor.fetchall.return_value = [
        ("sess_1", "Sales Analysis", "dataset_1", None, 3),
        ("sess_2", "Profit Analysis", "dataset_2", None, 1),
    ]

    with patch("app.api.sessions.get_connection", return_value=connection):
        result = list_sessions()

    assert result["total_sessions"] == 2
    assert len(result["sessions"]) == 2
    assert result["sessions"][0]["session_id"] == "sess_1"
    assert result["sessions"][0]["message_count"] == 3

    connection.cursor.return_value.execute.assert_called_once()
    connection.close.assert_called_once()


def test_list_sessions_empty():
    connection = MagicMock()
    cursor = connection.cursor.return_value
    cursor.description = [
        ("session_id",),
        ("title",),
        ("dataset_id",),
        ("created_at",),
        ("message_count",),
    ]
    cursor.fetchall.return_value = []

    with patch("app.api.sessions.get_connection", return_value=connection):
        result = list_sessions()

    assert result["total_sessions"] == 0
    assert result["sessions"] == []

    connection.close.assert_called_once()


def test_delete_session_deletes_messages_and_session():
    connection = MagicMock()
    connection.cursor.return_value.fetchone.return_value = ("sess_123",)

    with patch("app.api.sessions.get_connection", return_value=connection):
        from app.api.sessions import delete_session
        result = delete_session("sess_123")

    assert result == {
        "message": "Session deleted successfully",
        "session_id": "sess_123",
    }
    assert connection.cursor.return_value.execute.call_count == 3
    statements = [
        call.args[0]
        for call in connection.cursor.return_value.execute.call_args_list
    ]
    assert any("DELETE FROM session_messages" in statement for statement in statements)
    assert any("DELETE FROM sessions" in statement for statement in statements)
    connection.commit.assert_called_once()
    connection.close.assert_called_once()


def test_delete_session_not_found():
    connection = MagicMock()
    connection.cursor.return_value.fetchone.return_value = None

    with patch("app.api.sessions.get_connection", return_value=connection):
        from app.api.sessions import delete_session
        with pytest.raises(HTTPException) as exc:
            delete_session("missing_session")

    assert exc.value.status_code == 404
    connection.rollback.assert_called_once()
    connection.close.assert_called_once()
