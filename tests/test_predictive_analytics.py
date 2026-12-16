import pandas as pd

from backend.app.services.predictive_analytics import predict_metric

def test_predict_metric_returns_forecast():
    df = pd.DataFrame(
        {
            "date": pd.date_range("2025-01-01", periods=12, freq="MS"),
            "sales": [100000, 105000, 110000, 108000, 115000, 120000, 125000, 123000, 130000, 135000, 140000, 150000],
        }
    )

    result = predict_metric(df, "date", "sales", horizon=3)

    print(result)

    assert result["status"] == "success"
    assert len(result["forecast"]) == 3
    assert result["trend"] == "increasing"
    assert result["evaluation"] is not None
    assert "lower_bound" in result["forecast"][0]
    assert "upper_bound" in result["forecast"][0]

def test_predict_metric_rejects_missing_column():
    df = pd.DataFrame({"date": pd.date_range("2025-01-01", periods=12, freq="MS")})

    result = predict_metric(df, "date", "sales", horizon=3)

    assert result["status"] == "error"

def test_predict_metric_rejects_insufficient_data():
    df = pd.DataFrame(
        {
            "date": pd.date_range("2025-01-01", periods=3, freq="MS"),
            "sales": [100000, 110000, 120000],
        }
    )

    result = predict_metric(df, "date", "sales", horizon=3)

    assert result["status"] == "error"

if __name__ == "__main__":
    test_predict_metric_returns_forecast()
    test_predict_metric_rejects_missing_column()
    test_predict_metric_rejects_insufficient_data()
    print("All tests passed")