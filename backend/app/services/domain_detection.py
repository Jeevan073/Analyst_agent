
import re
from datetime import datetime, timezone

from app.storage.dataset_registry import get_connection
from app.services.profiling import load_dataset


DOMAIN_KEYWORDS = {
    "sales": [
        "order", "product", "customer", "revenue", "sales",
        "quantity", "price", "discount", "invoice", "region",
        "profit", "salesperson", "target", "commission"
    ],

    "finance": [
        "account", "balance", "payment", "expense", "income",
        "budget", "tax", "salary", "credit", "debit",
        "loan", "interest", "cash", "financial",
        "transaction", "amount", "ledger", "capital",
        "asset", "liability", "fund", "cost", "audit"
    ],

    "enterprise": [
        "employee", "department", "organization", "project",
        "manager", "team", "performance", "attendance",
        "designation", "branch", "resource", "workforce",
        "employee_id", "staff", "division", "role"
    ],

    "medical": [
        "patient", "diagnosis", "disease", "medicine",
        "hospital", "doctor", "treatment", "blood",
        "clinical", "symptom", "prescription", "medical",
        "patient_id", "drug", "test", "health"
    ]
}


VALID_DOMAINS = list(DOMAIN_KEYWORDS.keys())


def normalize_column(column):
    return re.sub(
        r"[^a-z0-9]+",
        "_",
        str(column).lower()
    ).strip("_")


def detect_domain(columns):
    scores = {
        domain: 0 for domain in VALID_DOMAINS
    }

    matched_columns = {
        domain: [] for domain in VALID_DOMAINS
    }

    for column in columns:
        normalized = normalize_column(column)
        words = set(normalized.split("_"))

        for domain, keywords in DOMAIN_KEYWORDS.items():

            matches = [
                keyword for keyword in keywords
                if keyword in words
                or keyword == normalized
            ]

            if matches:
                scores[domain] += len(matches)
                matched_columns[domain].append(str(column))

    best_domain = max(scores, key=scores.get)

    if scores[best_domain] == 0:
        best_domain = "unknown"

    return {
        "suggested_domain": best_domain,
        "scores": scores,
        "matched_columns": matched_columns
    }


def save_domain(dataset_id, domain, method):
    connection = get_connection()

    try:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS dataset_domains (
                dataset_id TEXT PRIMARY KEY,
                domain TEXT NOT NULL,
                detection_method TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)

        connection.execute("""
            INSERT INTO dataset_domains
                (dataset_id, domain, detection_method, updated_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(dataset_id) DO UPDATE SET
                domain = excluded.domain,
                detection_method = excluded.detection_method,
                updated_at = excluded.updated_at
        """, (
            dataset_id,
            domain,
            method,
            datetime.now(timezone.utc).isoformat()
        ))

        connection.commit()

    finally:
        connection.close()


def get_saved_domain(dataset_id):
    connection = get_connection()

    try:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS dataset_domains (
                dataset_id TEXT PRIMARY KEY,
                domain TEXT NOT NULL,
                detection_method TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)

        result = connection.execute("""
            SELECT domain, detection_method, updated_at
            FROM dataset_domains
            WHERE dataset_id = ?
        """, (dataset_id,)).fetchone()

        if result is None:
            return None

        return {
            "domain": result[0],
            "detection_method": result[1],
            "updated_at": result[2]
        }

    finally:
        connection.close()


def process_domain(dataset):
    dataframe = load_dataset(
        dataset["file_path"],
        dataset["file_format"]
    )

    return detect_domain(dataframe.columns)
