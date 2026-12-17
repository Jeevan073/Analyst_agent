import pandas as pd

from app.services.eda_engine import analyze_dataset


def test_eda_returns_numeric_categorical_and_quality_results(tmp_path):
    path = tmp_path / "sample.csv"
    pd.DataFrame({
        "revenue": [10, 12, 11, 13, 100],
        "region": ["North", "South", "North", "West", "North"],
        "quantity": [1, 2, 2, 3, 4],
    }).to_csv(path, index=False)

    result = analyze_dataset(str(path), "csv")

    assert result["row_count"] == 5
    assert result["column_count"] == 3
    assert result["numeric_column_count"] == 2
    assert result["categorical_column_count"] == 1
    assert result["numeric_summary"][0]["column"] == "revenue"
    assert result["distributions"]["revenue"]["type"] == "histogram"
    assert result["outlier_summary"][0]["method"] == "IQR"
    assert result["correlations"]
    assert result["categorical_summary"][0]["top_values"][0]["value"] == "North"


def test_eda_handles_missing_values_and_constant_numeric_column(tmp_path):
    path = tmp_path / "sample.csv"
    pd.DataFrame({
        "score": [5, 5, None, 5],
        "group": ["A", None, "A", "B"],
    }).to_csv(path, index=False)

    result = analyze_dataset(str(path), "csv")

    assert result["missing_cell_count"] == 2
    assert result["numeric_summary"][0]["missing"] == 1
    assert result["distributions"]["score"]["bins"]
    assert result["outlier_summary"][0]["outlier_count"] == 0
