
import re
from datetime import datetime, timezone

from app.storage.database import get_connection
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
        "employee_id", "staff", "division", "role",
        # Delivery and logistics operations (e.g. food-delivery datasets).
        "delivery", "delivery_time", "delivery_time_min", "courier",
        "courier_experience", "courier_experience_yrs", "traffic",
        "traffic_level", "weather", "vehicle", "vehicle_type",
        "distance", "distance_km", "fleet", "route", "time_of_day"
    ],

    "medical": [
        "patient", "diagnosis", "disease", "medicine",
        "hospital", "doctor", "treatment", "blood",
        "clinical", "symptom", "prescription", "medical",
        "patient_id", "drug", "test", "health"
    ],

    "real_estate": [
        "suburb", "address", "rooms", "bedroom", "bedroom2",
        "bathroom", "property", "propertycount", "property_count",
        "landsize", "land_size", "buildingarea", "building_area",
        "yearbuilt", "year_built", "councilarea", "council_area",
        "postcode", "regionname", "region_name", "seller",
        "seller_g", "distance", "latitude", "longitude"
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
    """Suggest a domain only when the available column evidence is strong enough.

    Confidence is based on the share of domain-specific keyword evidence
    belonging to the leading domain. Close competing scores are reported as
    ambiguous instead of silently assigning a potentially incorrect domain.
    """
    scores = {domain: 0 for domain in VALID_DOMAINS}
    matched_columns = {domain: [] for domain in VALID_DOMAINS}

    for column in columns:
        normalized = normalize_column(column)
        words = set(normalized.split("_"))

        for domain, keywords in DOMAIN_KEYWORDS.items():
            matches = [
                keyword for keyword in keywords
                if keyword in words or keyword == normalized
            ]
            if matches:
                # Count a column once per matched keyword, while retaining
                # the actual source column names for explainability.
                scores[domain] += len(matches)
                matched_columns[domain].append(str(column))

    ranked = sorted(scores.items(), key=lambda item: item[1], reverse=True)
    best_domain, best_score = ranked[0]
    second_domain, second_score = ranked[1] if len(ranked) > 1 else ("unknown", 0)
    total_score = sum(scores.values())

    confidence = round(best_score / total_score, 4) if total_score else 0.0
    margin = best_score - second_score
    ambiguous = (
        best_score > 0
        and second_score > 0
        and margin <= max(1, round(best_score * 0.15))
    )

    # A single weak keyword is not enough to classify a dataset reliably.
    insufficient_evidence = best_score < 2
    suggested_domain = (
        best_domain
        if best_score > 0 and not ambiguous and not insufficient_evidence
        else "unknown"
    )

    if total_score == 0:
        reason = "No domain-specific columns were detected."
    elif insufficient_evidence:
        reason = "Not enough domain-specific column evidence; choose a domain manually."
    elif ambiguous:
        reason = (
            f"Evidence is split between {best_domain} and {second_domain}; "
            "choose a domain manually."
        )
    else:
        reason = f"{best_domain} has the strongest column evidence."

    return {
        "suggested_domain": suggested_domain,
        "candidate_domain": best_domain if best_score else "unknown",
        "confidence": confidence,
        "is_ambiguous": ambiguous,
        "runner_up_domain": second_domain if second_score else None,
        "reason": reason,
        "scores": scores,
        "matched_columns": matched_columns,
    }


def initialize_domain_table():
    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS dataset_domains (
                dataset_id TEXT PRIMARY KEY,
                domain TEXT NOT NULL,
                detection_method TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)
        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()


def save_domain(dataset_id, domain, method):
    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            INSERT INTO dataset_domains
                (dataset_id, domain, detection_method, updated_at)
            VALUES (%s, %s, %s, %s)
            ON CONFLICT (dataset_id) DO UPDATE SET
                domain = EXCLUDED.domain,
                detection_method = EXCLUDED.detection_method,
                updated_at = EXCLUDED.updated_at
        """, (
            dataset_id,
            domain,
            method,
            datetime.now(timezone.utc).isoformat()
        ))

        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()


def get_saved_domain(dataset_id):
    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            SELECT domain, detection_method, updated_at
            FROM dataset_domains
            WHERE dataset_id = %s
        """, (dataset_id,))

        result = cursor.fetchone()

        if result is None:
            return None

        return {
            "domain": result[0],
            "detection_method": result[1],
            "updated_at": result[2]
        }

    finally:
        cursor.close()
        connection.close()


def process_domain(dataset):
    dataframe = load_dataset(
        dataset["file_path"],
        dataset["file_format"]
    )

    return detect_domain(dataframe.columns)
