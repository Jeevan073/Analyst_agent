
import pandas as pd
import pytest

from app.services import cleaning


def test_generate_missing_value_proposal(monkeypatch):
    df = pd.DataFrame({
        "Sales": [100, None, 300]
    })

    monkeypatch.setattr(
        cleaning,
        "load_dataset",
        lambda *args: df
    )

    result = cleaning.generate_cleaning_proposals(
        "sample.csv", "csv"
    )

    assert result["total_proposals"] == 1
    assert result["proposals"][0]["proposal_id"] == "fill_missing:Sales"
    assert result["proposals"][0]["strategy"] == "median"


def test_generate_duplicate_proposal(monkeypatch):
    df = pd.DataFrame({
        "Product": ["Laptop", "Mobile", "Laptop"]
    })

    monkeypatch.setattr(
        cleaning,
        "load_dataset",
        lambda *args: df
    )

    result = cleaning.generate_cleaning_proposals(
        "sample.csv", "csv"
    )

    assert any(
        item["proposal_id"] == "remove_duplicates"
        for item in result["proposals"]
    )


def test_generate_whitespace_proposal(monkeypatch):
    df = pd.DataFrame({
        "Product": [" Laptop ", "Mobile"]
    })

    monkeypatch.setattr(
        cleaning,
        "load_dataset",
        lambda *args: df
    )

    result = cleaning.generate_cleaning_proposals(
        "sample.csv", "csv"
    )

    assert any(
        item["proposal_id"] == "trim_whitespace:Product"
        for item in result["proposals"]
    )


def test_invalid_proposal_id(monkeypatch):
    df = pd.DataFrame({
        "Sales": [100, 200]
    })

    monkeypatch.setattr(
        cleaning,
        "load_dataset",
        lambda *args: df
    )

    with pytest.raises(ValueError):
        cleaning.apply_cleaning(
            "test_dataset",
            "sample.csv",
            "csv",
            ["invalid_proposal"]
        )
        
def test_apply_cleaning_success(tmp_path, monkeypatch):
    import pandas as pd
    from unittest.mock import MagicMock, patch

    from app.services import cleaning

    original_df = pd.DataFrame({
        "Sales": [10, None, 30]
    })

    # Keep generated files inside pytest's temporary directory.
    fake_file = tmp_path / "root" / "app" / "services" / "cleaning.py"
    monkeypatch.setattr(cleaning, "__file__", str(fake_file))

    # Return a fresh DataFrame on every load.
    monkeypatch.setattr(
        cleaning,
        "load_dataset",
        lambda *args: original_df.copy()
    )

    connection = MagicMock()

    with patch(
        "app.services.cleaning.get_connection",
        return_value=connection
    ), patch(
        "app.services.cleaning.get_saved_domain",
        return_value={"domain": "enterprise", "detection_method": "automatic"}
    ), patch(
        "app.services.cleaning.save_domain"
    ) as mock_save_domain:
        result = cleaning.apply_cleaning(
            dataset_id="dataset_test",
            file_path="dummy.csv",
            file_format="csv",
            approved_ids=["fill_missing:Sales"]
        )

    # Check returned metadata and inherited domain.
    mock_save_domain.assert_called_once_with(
        result["cleaned_id"], "enterprise", "inherited"
    )
    assert result["source_dataset_id"] == "dataset_test"
    assert result["file_format"] == "csv"
    assert result["original_rows"] == 3
    assert result["cleaned_rows"] == 3
    assert result["cleaned_file"].endswith(".csv")

    # Check actual cleaned file.
    output_path = tmp_path / "root" / "cleaned" / result["cleaned_file"]
    assert output_path.exists()

    cleaned_df = pd.read_csv(output_path)
    assert cleaned_df["Sales"].tolist() == [10.0, 20.0, 30.0]

    # Check database persistence.
    connection.cursor.return_value.execute.assert_called_once()
    connection.commit.assert_called_once()
    connection.close.assert_called_once()

    # Original dataset remains unchanged.
    assert pd.isna(original_df.loc[1, "Sales"])




def test_cleaning_output_is_removed_when_registry_registration_fails(tmp_path, monkeypatch):
    from unittest.mock import patch

    original_df = pd.DataFrame({"value": [1, 2, 3]})
    fake_file = tmp_path / "root" / "app" / "services" / "cleaning.py"
    monkeypatch.setattr(cleaning, "__file__", str(fake_file))
    monkeypatch.setattr(
        cleaning, "load_dataset", lambda *args: original_df.copy()
    )

    def fail_registration(_metadata):
        raise RuntimeError("registry unavailable")

    monkeypatch.setattr(cleaning, "register_dataset", fail_registration)

    with pytest.raises(RuntimeError, match="registry unavailable"):
        cleaning.apply_cleaning(
            dataset_id="source_dataset",
            file_path="source.csv",
            file_format="csv",
            approved_ids=[],
        )

    output_dir = tmp_path / "root" / "cleaned"
    assert not output_dir.exists() or list(output_dir.iterdir()) == []


def test_get_cleaning_lineage_returns_source_and_cleaned_records():
    from unittest.mock import MagicMock, patch

    connection = MagicMock()
    cursor = connection.cursor.return_value
    cursor.fetchall.return_value = [
        (
            "cleaned_123",
            "source_456",
            "/data/cleaned/cleaned_123.csv",
            '[{"proposal_id":"remove_duplicates"}]',
            "2026-12-17T10:00:00",
        )
    ]

    with patch(
        "app.services.cleaning.get_connection",
        return_value=connection,
    ):
        result = cleaning.get_cleaning_lineage("source_456")

    assert len(result) == 1
    assert result[0]["cleaned_id"] == "cleaned_123"
    assert result[0]["source_dataset_id"] == "source_456"
    assert result[0]["approved_operations"][0]["proposal_id"] == "remove_duplicates"
    connection.close.assert_called_once()
