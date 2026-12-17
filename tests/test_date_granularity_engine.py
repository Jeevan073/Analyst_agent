import sys
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

from app.services.analytics_engine import execute_analytics


def test_monthly_date_grouping_returns_chronological_buckets(tmp_path):
    source = tmp_path / "sales.csv"
    pd.DataFrame(
        {
            "Order_Date": [
                "2024-02-10",
                "2024-01-03",
                "2024-02-20",
                "2024-03-01",
            ],
            "Sales_Amount": [20.0, 10.0, 30.0, 40.0],
        }
    ).to_csv(source, index=False)

    result = execute_analytics(
        file_path=str(source),
        file_format="csv",
        operation="sum",
        column="Sales_Amount",
        group_by="Order_Date",
        date_granularity="month",
    )

    assert result["result_count"] == 3
    assert result["results"] == [
        {"Order_Date": "2024-01", "result": 10.0},
        {"Order_Date": "2024-02", "result": 50.0},
        {"Order_Date": "2024-03", "result": 40.0},
    ]


def test_quarterly_date_grouping(tmp_path):
    source = tmp_path / "sales.csv"
    pd.DataFrame(
        {
            "Order_Date": ["2024-01-03", "2024-03-20", "2024-04-01"],
            "Sales_Amount": [10.0, 20.0, 30.0],
        }
    ).to_csv(source, index=False)

    result = execute_analytics(
        file_path=str(source),
        file_format="csv",
        operation="sum",
        column="Sales_Amount",
        group_by="Order_Date",
        date_granularity="quarter",
    )

    assert result["results"] == [
        {"Order_Date": "2024Q1", "result": 30.0},
        {"Order_Date": "2024Q2", "result": 30.0},
    ]


def test_date_granularity_rejects_non_date_column(tmp_path):
    source = tmp_path / "sales.csv"
    pd.DataFrame(
        {"Region": ["North", "South"], "Sales_Amount": [10.0, 20.0]}
    ).to_csv(source, index=False)

    try:
        execute_analytics(
            file_path=str(source),
            file_format="csv",
            operation="sum",
            column="Sales_Amount",
            group_by="Region",
            date_granularity="month",
        )
    except ValueError as error:
        assert "valid dates" in str(error)
    else:
        raise AssertionError("Expected invalid date grouping to fail")
