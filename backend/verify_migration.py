
from app.storage.database import get_connection

TABLES = [
    "datasets",
    "dataset_domains",
    "cleaning_runs",
    "exports",
    "sessions",
    "session_messages",
]

EXPECTED = {
    "datasets": 7,
    "dataset_domains": 6,
    "cleaning_runs": 2,
    "exports": 10,
    "sessions": 2,
    "session_messages": 3,
}

connection = get_connection()
cursor = connection.cursor()

try:
    total = 0

    print("\n========== FINAL NEON VERIFICATION ==========")

    for table in TABLES:
        cursor.execute(f"SELECT COUNT(*) FROM {table}")
        count = cursor.fetchone()[0]

        total += count
        status = "PASS" if count == EXPECTED[table] else "CHECK"

        print(
            f"{table}: {count} "
            f"(expected {EXPECTED[table]}) - {status}"
        )

    print("---------------------------------------------")
    print(f"TOTAL RECORDS: {total}")
    print("EXPECTED TOTAL: 30")
    print("RESULT:", "SUCCESS" if total == 30 else "CHECK REQUIRED")

finally:
    cursor.close()
    connection.close()
