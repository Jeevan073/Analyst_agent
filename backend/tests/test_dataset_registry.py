from unittest.mock import MagicMock, patch

from app.storage.dataset_registry import (
    initialize_database,
    register_dataset,
    get_dataset,
    list_datasets,
)


def test_initialize_database():
    connection = MagicMock()
    cursor = connection.cursor.return_value

    with patch(
        "app.storage.dataset_registry.get_connection",
        return_value=connection,
    ):
        initialize_database()

    assert cursor.execute.called
    connection.commit.assert_called_once()
    cursor.close.assert_called_once()
    connection.close.assert_called_once()


def test_register_dataset():
    connection = MagicMock()
    metadata = {
        "dataset_id": "ds_test123",
        "original_filename": "sales.csv",
        "stored_filename": "stored_sales.csv",
        "file_format": "csv",
        "file_size": 1024,
        "file_path": "uploads/stored_sales.csv",
        "uploaded_at": "2026-12-15T10:00:00",
    }

    with patch(
        "app.storage.dataset_registry.get_connection",
        return_value=connection,
    ):
        result = register_dataset(metadata)

    assert result == metadata
    connection.cursor.return_value.execute.assert_called_once()
    connection.commit.assert_called_once()
    connection.cursor.return_value.close.assert_called_once()
    connection.close.assert_called_once()


def test_get_dataset_found():
    connection = MagicMock()
    cursor = connection.cursor.return_value

    cursor.fetchone.return_value = (
        "ds_test123",
        "sales.csv",
        "stored_sales.csv",
        "csv",
        1024,
        "uploads/stored_sales.csv",
        "2026-12-15T10:00:00",
    )

    cursor.description = [
        ("dataset_id",),
        ("original_filename",),
        ("stored_filename",),
        ("file_format",),
        ("file_size",),
        ("file_path",),
        ("uploaded_at",),
    ]

    with patch(
        "app.storage.dataset_registry.get_connection",
        return_value=connection,
    ):
        result = get_dataset("ds_test123")

    assert result["dataset_id"] == "ds_test123"
    assert result["original_filename"] == "sales.csv"
    assert result["file_format"] == "csv"

    connection.close.assert_called_once()


def test_get_dataset_not_found():
    connection = MagicMock()
    connection.cursor.return_value.fetchone.return_value = None

    with patch(
        "app.storage.dataset_registry.get_connection",
        return_value=connection,
    ):
        result = get_dataset("ds_missing")

    assert result is None
    connection.close.assert_called_once()


def test_list_datasets_returns_newest_first():
    connection = MagicMock()
    cursor = connection.cursor.return_value
    cursor.fetchall.return_value = [
        (
            "ds_new", "new.csv", "ds_new.csv", "csv", 200,
            "uploads/ds_new.csv", "2026-12-17T10:00:00",
        ),
        (
            "ds_old", "old.csv", "ds_old.csv", "csv", 100,
            "uploads/ds_old.csv", "2026-12-16T10:00:00",
        ),
    ]
    cursor.description = [
        ("dataset_id",),
        ("original_filename",),
        ("stored_filename",),
        ("file_format",),
        ("file_size",),
        ("file_path",),
        ("uploaded_at",),
    ]

    with patch(
        "app.storage.dataset_registry.get_connection",
        return_value=connection,
    ):
        result = list_datasets()

    assert [item["dataset_id"] for item in result] == ["ds_new", "ds_old"]
    assert "ORDER BY uploaded_at DESC" in cursor.execute.call_args.args[0]
    connection.close.assert_called_once()


def test_list_datasets_returns_empty_list():
    connection = MagicMock()
    cursor = connection.cursor.return_value
    cursor.fetchall.return_value = []
    cursor.description = [
        ("dataset_id",),
        ("original_filename",),
        ("stored_filename",),
        ("file_format",),
        ("file_size",),
        ("file_path",),
        ("uploaded_at",),
    ]

    with patch(
        "app.storage.dataset_registry.get_connection",
        return_value=connection,
    ):
        result = list_datasets()

    assert result == []
    connection.close.assert_called_once()
