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


def test_eda_builds_date_trends_and_category_numeric_comparisons(tmp_path):
    path = tmp_path / "sales.csv"
    pd.DataFrame({
        "order_date": ["2025-01-01", "2025-01-02", "2025-02-01", "2025-02-03"],
        "region": ["North", "South", "North", "South"],
        "revenue": [10, 20, 30, 40],
    }).to_csv(path, index=False)

    result = analyze_dataset(str(path), "csv")

    assert "order_date" in result["date_columns"]
    trend = next(
        item for item in result["date_numeric_series"]
        if item["date_column"] == "order_date" and item["value_column"] == "revenue"
    )
    assert trend["interval"] == "day"
    assert sum(point["sum"] for point in trend["points"]) == 100
    assert all({"median", "min", "max"}.issubset(point) for point in trend["points"])

    comparison = next(
        item for item in result["grouped_comparisons"]
        if item["category_column"] == "region" and item["value_column"] == "revenue"
    )
    assert {group["category"] for group in comparison["groups"]} == {"North", "South"}
    assert all(len(group["box"]) == 5 for group in comparison["groups"])
    north = next(group for group in comparison["groups"] if group["category"] == "North")
    assert north["sum"] == 40
    assert north["mean"] == 20
    assert north["median"] == 20
    assert north["min"] == 10
    assert north["max"] == 30
    assert north["count"] == 2


def test_eda_detects_day_first_date_strings_for_line_charts(tmp_path):
    path = tmp_path / "melbourne.csv"
    pd.DataFrame({
        "Date": ["03/01/2016", "04/01/2016", "05/02/2016", "06/02/2016"],
        "Suburb": ["North", "South", "North", "South"],
        "Price": [500000, 600000, 550000, 650000],
    }).to_csv(path, index=False)

    result = analyze_dataset(str(path), "csv")

    assert "Date" in result["date_columns"]
    trend = next(
        item for item in result["date_numeric_series"]
        if item["date_column"] == "Date" and item["value_column"] == "Price"
    )
    assert len(trend["points"]) >= 2



def test_eda_excludes_identifier_columns_from_numeric_and_categorical_analysis(tmp_path):
    path = tmp_path / "delivery.csv"
    pd.DataFrame({
        "Order_ID": [1001, 1002, 1003, 1004],
        "Distance_km": [2.5, 5.0, 7.5, 10.0],
        "Weather": ["Clear", "Rainy", "Clear", "Windy"],
        "Customer_UUID": ["a1", "b2", "c3", "d4"],
    }).to_csv(path, index=False)

    result = analyze_dataset(str(path), "csv")

    assert result["identifier_columns"] == ["Order_ID", "Customer_UUID"]
    assert result["identifier_column_count"] == 2
    assert [item["column"] for item in result["numeric_summary"]] == ["Distance_km"]
    assert [item["column"] for item in result["categorical_summary"]] == ["Weather"]
    assert list(result["distributions"]) == ["Distance_km"]
    assert result["numeric_column_count"] == 1
