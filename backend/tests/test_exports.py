
from unittest.mock import MagicMock, patch

from app.api.exports import (
    initialize_exports_table,
    save_export,
    get_export,
)


def test_initialize_exports_table():
    connection = MagicMock()

    with patch(
        "app.api.exports.get_connection",
        return_value=connection,
    ):
        initialize_exports_table()

    connection.cursor.return_value.execute.assert_called_once()
    connection.commit.assert_called_once()
    connection.close.assert_called_once()


def test_save_export():
    connection = MagicMock()

    export_info = {
        "export_id": "exp_test123",
        "filename": "sales.csv",
        "file_path": "exports/sales.csv",
        "format": "csv",
    }

    with patch(
        "app.api.exports.get_connection",
        return_value=connection,
    ):
        save_export(export_info)

    connection.cursor.return_value.execute.assert_called_once()
    connection.commit.assert_called_once()
    connection.close.assert_called_once()


def test_get_export_found():
    connection = MagicMock()
    cursor = connection.cursor.return_value

    cursor.fetchone.return_value = (
        "exp_test123",
        "sales.csv",
        "exports/sales.csv",
        "csv",
    )

    cursor.description = [
        ("export_id",),
        ("filename",),
        ("file_path",),
        ("file_format",),
    ]

    with patch(
        "app.api.exports.get_connection",
        return_value=connection,
    ):
        result = get_export("exp_test123")

    assert result["export_id"] == "exp_test123"
    assert result["filename"] == "sales.csv"
    assert result["file_format"] == "csv"
    connection.close.assert_called_once()


def test_get_export_not_found():
    connection = MagicMock()
    connection.cursor.return_value.fetchone.return_value = None

    with patch(
        "app.api.exports.get_connection",
        return_value=connection,
    ):
        result = get_export("exp_missing")

    assert result is None
    connection.close.assert_called_once()
