
from uuid import uuid4
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.storage.database import get_connection


router = APIRouter(prefix="/api/sessions", tags=["Sessions"])


# Initialize PostgreSQL tables
def initialize_sessions_table():
    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS sessions (
                session_id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                dataset_id TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS session_messages (
                message_id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL REFERENCES sessions(session_id),
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)

        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()


# Request models
class CreateSessionRequest(BaseModel):
    title: str = "New Analytics Session"
    dataset_id: Optional[str] = None


class SaveMessageRequest(BaseModel):
    role: str
    content: str = Field(min_length=1)


# 1. Create a new session
@router.post("")
def create_session(request: CreateSessionRequest):

    session_id = "sess_" + uuid4().hex

    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            INSERT INTO sessions (session_id, title, dataset_id)
            VALUES (%s, %s, %s)
            """,
            (session_id, request.title, request.dataset_id)
        )

        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()

    return {
        "message": "Session created successfully",
        "session_id": session_id,
        "title": request.title,
        "dataset_id": request.dataset_id
    }


# 2. Save a user or assistant message
@router.post("/{session_id}/messages")
def save_message(session_id: str, request: SaveMessageRequest):

    if request.role not in ["user", "assistant", "system"]:
        raise HTTPException(
            status_code=400,
            detail="Role must be user, assistant, or system"
        )

    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            "SELECT session_id FROM sessions WHERE session_id = %s",
            (session_id,)
        )

        session = cursor.fetchone()

        if session is None:
            raise HTTPException(
                status_code=404,
                detail="Session not found"
            )

        message_id = "msg_" + uuid4().hex

        cursor.execute(
            """
            INSERT INTO session_messages
            (message_id, session_id, role, content)
            VALUES (%s, %s, %s, %s)
            """,
            (message_id, session_id, request.role, request.content)
        )

        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()

    return {
        "message": "Message saved successfully",
        "message_id": message_id,
        "session_id": session_id,
        "role": request.role
    }


# 3. Retrieve messages from a session
@router.get("/{session_id}/history")
def get_session_history(session_id: str):

    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            SELECT session_id, title, dataset_id, created_at
            FROM sessions
            WHERE session_id = %s
            """,
            (session_id,)
        )

        session_row = cursor.fetchone()

        if session_row is None:
            raise HTTPException(
                status_code=404,
                detail="Session not found"
            )

        session_columns = [column[0] for column in cursor.description]
        session_data = dict(zip(session_columns, session_row))

        cursor.execute(
            """
            SELECT message_id, role, content, created_at
            FROM session_messages
            WHERE session_id = %s
            ORDER BY created_at ASC, message_id ASC
            """,
            (session_id,)
        )

        messages = [
            dict(zip(
                [column[0] for column in cursor.description],
                row
            ))
            for row in cursor.fetchall()
        ]

    finally:
        cursor.close()
        connection.close()

    return {
        "session": session_data,
        "message_count": len(messages),
        "messages": messages
    }


# 4. Retrieve all sessions
@router.get("")
def list_sessions():

    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            SELECT
                s.session_id,
                s.title,
                s.dataset_id,
                s.created_at,
                COUNT(m.message_id) AS message_count
            FROM sessions s
            LEFT JOIN session_messages m
                ON s.session_id = m.session_id
            GROUP BY
                s.session_id,
                s.title,
                s.dataset_id,
                s.created_at
            ORDER BY s.created_at DESC, s.session_id ASC
        """)

        columns = [column[0] for column in cursor.description]

        sessions = [
            dict(zip(columns, row))
            for row in cursor.fetchall()
        ]

    finally:
        cursor.close()
        connection.close()

    return {
        "total_sessions": len(sessions),
        "sessions": sessions
    }


@router.delete("/{session_id}")
def delete_session(session_id: str):
    """Permanently delete one conversation and its saved messages."""

    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            "SELECT session_id FROM sessions WHERE session_id = %s",
            (session_id,)
        )
        if cursor.fetchone() is None:
            raise HTTPException(status_code=404, detail="Session not found")

        cursor.execute(
            "DELETE FROM session_messages WHERE session_id = %s",
            (session_id,)
        )
        cursor.execute(
            "DELETE FROM sessions WHERE session_id = %s",
            (session_id,)
        )
        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()

    return {"message": "Session deleted successfully", "session_id": session_id}


# Initialize tables when this module loads
#initialize_sessions_table()
