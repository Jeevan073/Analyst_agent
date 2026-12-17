
from unittest.mock import MagicMock, patch

from app.services.domain_detection import (
    normalize_column,
    detect_domain,
    initialize_domain_table,
    save_domain,
    get_saved_domain,
    process_domain,
)


def test_normalize_column():
    assert normalize_column("Customer Name") == "customer_name"
    assert normalize_column("EMPLOYEE-ID") == "employee_id"


def test_detect_sales_domain():
    result = detect_domain([
        "Customer",
        "Product",
        "Revenue",
        "Region",
    ])

    assert result["suggested_domain"] == "sales"
    assert result["scores"]["sales"] > 0
    assert "Customer" in result["matched_columns"]["sales"]


def test_detect_finance_domain():
    result = detect_domain([
        "Account",
        "Balance",
        "Transaction",
        "Tax",
    ])

    assert result["suggested_domain"] == "finance"
    assert result["scores"]["finance"] > 0


def test_detect_enterprise_domain():
    result = detect_domain([
        "Employee",
        "Department",
        "Manager",
        "Attendance",
    ])

    assert result["suggested_domain"] == "enterprise"
    assert result["scores"]["enterprise"] > 0


def test_detect_medical_domain():
    result = detect_domain([
        "Patient",
        "Diagnosis",
        "Hospital",
        "Treatment",
    ])

    assert result["suggested_domain"] == "medical"
    assert result["scores"]["medical"] > 0


def test_detect_real_estate_domain():
    result = detect_domain([
        "Suburb", "Address", "Rooms", "Type", "Price", "Bedroom2",
        "Bathroom", "Landsize", "BuildingArea", "YearBuilt",
        "CouncilArea", "Postcode", "Regionname", "Propertycount",
    ])

    assert result["suggested_domain"] == "real_estate"
    assert result["scores"]["real_estate"] > result["scores"]["sales"]
    assert "Landsize" in result["matched_columns"]["real_estate"]


def test_detect_unknown_domain():
    result = detect_domain([
        "RandomColumn",
        "UnknownField",
    ])

    assert result["suggested_domain"] == "unknown"


def test_initialize_domain_table():
    connection = MagicMock()

    with patch(
        "app.services.domain_detection.get_connection",
        return_value=connection,
    ):
        initialize_domain_table()

    connection.cursor.return_value.execute.assert_called_once()
    connection.commit.assert_called_once()
    connection.cursor.return_value.close.assert_called_once()
    connection.close.assert_called_once()


def test_save_domain():
    connection = MagicMock()

    with patch(
        "app.services.domain_detection.get_connection",
        return_value=connection,
    ):
        save_domain("ds_test123", "sales", "manual")

    connection.cursor.return_value.execute.assert_called_once()
    connection.commit.assert_called_once()
    connection.cursor.return_value.close.assert_called_once()
    connection.close.assert_called_once()


def test_get_saved_domain_found():
    connection = MagicMock()
    cursor = connection.cursor.return_value

    cursor.fetchone.return_value = (
        "sales",
        "automatic",
        "2026-12-15T10:00:00+00:00",
    )

    with patch(
        "app.services.domain_detection.get_connection",
        return_value=connection,
    ):
        result = get_saved_domain("ds_test123")

    assert result["domain"] == "sales"
    assert result["detection_method"] == "automatic"
    assert result["updated_at"] == "2026-12-15T10:00:00+00:00"
    connection.close.assert_called_once()


def test_get_saved_domain_not_found():
    connection = MagicMock()
    connection.cursor.return_value.fetchone.return_value = None

    with patch(
        "app.services.domain_detection.get_connection",
        return_value=connection,
    ):
        result = get_saved_domain("ds_missing")

    assert result is None
    connection.close.assert_called_once()


@patch("app.services.domain_detection.load_dataset")
def test_process_domain(mock_load_dataset):
    import pandas as pd

    mock_load_dataset.return_value = pd.DataFrame(
        columns=["Customer", "Product", "Revenue"]
    )

    dataset = {
        "file_path": "uploads/sales.csv",
        "file_format": "csv",
    }

    result = process_domain(dataset)

    mock_load_dataset.assert_called_once_with(
        "uploads/sales.csv",
        "csv",
    )
    assert result["suggested_domain"] == "sales"
