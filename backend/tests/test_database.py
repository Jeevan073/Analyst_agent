
import pytest
from unittest.mock import patch, MagicMock

from app.storage.database import get_connection


def test_missing_database_url():
    with patch("app.storage.database.os.getenv", return_value=None):
        with pytest.raises(RuntimeError, match="DATABASE_URL is not configured"):
            get_connection()


@patch("app.storage.database.pg8000.connect")
@patch("app.storage.database.os.getenv")
def test_successful_database_connection(mock_getenv, mock_connect):
    mock_getenv.return_value = (
        "postgresql://test_user:test_password@localhost:5432/test_db"
    )

    mock_connection = MagicMock()
    mock_connect.return_value = mock_connection

    result = get_connection()

    assert result == mock_connection

    mock_connect.assert_called_once()

    kwargs = mock_connect.call_args.kwargs

    assert kwargs["user"] == "test_user"
    assert kwargs["password"] == "test_password"
    assert kwargs["host"] == "localhost"
    assert kwargs["port"] == 5432
    assert kwargs["database"] == "test_db"
    assert kwargs["ssl_context"] is not None
