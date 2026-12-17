import pandas as pd

from app.services.profiling import profile_dataset


def test_profile_quality_score_reports_missing_duplicates_and_whitespace(monkeypatch):
    frame = pd.DataFrame({
        "name": [" Alice ", "Bob", "Bob", "Bob"],
        "amount": [10.0, None, 20.0, 20.0],
    })
    monkeypatch.setattr(
        "app.services.profiling.load_dataset",
        lambda _path, _format: frame,
    )

    result = profile_dataset("unused.csv", "csv")

    assert result["quality"]["score"] < 100
    assert result["quality"]["dimensions"]["completeness"] < 100
    assert result["quality"]["dimensions"]["uniqueness"] < 100
    assert result["quality"]["dimensions"]["formatting"] < 100
    assert {issue["type"] for issue in result["quality"]["issues"]} == {
        "missing_values", "duplicate_rows", "whitespace"
    }


def test_profile_quality_score_is_full_for_clean_data(monkeypatch):
    frame = pd.DataFrame({
        "name": ["Alice", "Bob"],
        "amount": [10.0, 20.0],
    })
    monkeypatch.setattr(
        "app.services.profiling.load_dataset",
        lambda _path, _format: frame,
    )

    result = profile_dataset("unused.csv", "csv")

    assert result["quality"]["score"] == 100
    assert result["quality"]["dimensions"] == {
        "completeness": 100,
        "uniqueness": 100,
        "formatting": 100,
    }
    assert result["quality"]["issues"] == []
