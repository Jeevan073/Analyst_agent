from pathlib import Path

import pytest
from fastapi import HTTPException

from app.services.ingestion import _validate_dataset_file


def test_validate_csv_dataset(tmp_path: Path):
    dataset = tmp_path / "sales.csv"
    dataset.write_text("order_id,revenue\n1,125.50\n2,80.00\n", encoding="utf-8")

    _validate_dataset_file(dataset, ".csv")


def test_reject_corrupted_json_dataset(tmp_path: Path):
    dataset = tmp_path / "broken.json"
    dataset.write_text('{"orders": [}', encoding="utf-8")

    with pytest.raises(HTTPException) as error:
        _validate_dataset_file(dataset, ".json")

    assert error.value.status_code == 400
    assert "Invalid or corrupted JSON file" in error.value.detail


def test_reject_dataset_without_columns(tmp_path: Path):
    dataset = tmp_path / "empty.csv"
    dataset.write_text("", encoding="utf-8")

    with pytest.raises(HTTPException) as error:
        _validate_dataset_file(dataset, ".csv")

    assert error.value.status_code == 400
