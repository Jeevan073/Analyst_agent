# Predictive Analytics Module

Forecasts future monthly values of a metric from historical data.

## Usage

    from backend.app.services.predictive_analytics import predict_metric

    result = predict_metric(
        df,
        date_column="date",
        target_column="sales",
        horizon=3,
    )

## Inputs

- df: pandas DataFrame containing the dataset
- date_column: name of the date column
- target_column: name of the metric column to forecast
- horizon: number of future months to predict, from 1 to 12

## Output

On success, returns a dictionary with:

- status: "success"
- target_metric, time_column, horizon
- historical_periods: number of months used
- trend: "increasing", "decreasing" or "stable"
- monthly_change and monthly_growth_percent
- forecast: list of period, predicted_value, lower_bound, upper_bound
- evaluation: holdout MAE and RMSE when at least 9 months are available
- explanation: plain-language summary for the Agent to present
- assumptions and warnings

On invalid input, returns status "error" with a message. The module does not raise exceptions for missing columns or insufficient data.

## Notes

- Data is aggregated monthly before forecasting.
- At least 6 months of history are required.
- Missing months are interpolated and reported in warnings.
- Forecast values include a confidence range. Future results are not guaranteed.

## Tests

    $env:PYTHONPATH="."; python tests/test_predictive_analytics.py