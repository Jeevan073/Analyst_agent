
import sqlite3
from app.storage.database import get_connection

SQLITE_PATH = "storage/datasets.db"

TABLES = {
    "datasets": "dataset_id",
    "dataset_domains": "dataset_id",
    "cleaning_runs": "cleaned_id",
    "exports": "export_id",
    "sessions": "session_id",
    "session_messages": "message_id",
}

sqlite_conn = sqlite3.connect(SQLITE_PATH)
sqlite_cursor = sqlite_conn.cursor()

pg_conn = get_connection()
pg_cursor = pg_conn.cursor()

try:
    for table, primary_key in TABLES.items():
        print(f"\n{'=' * 55}")
        print(f"TABLE: {table}")
        print("=" * 55)

        sqlite_cursor.execute(
            f"SELECT {primary_key} FROM {table}"
        )
        sqlite_ids = {
            row[0] for row in sqlite_cursor.fetchall()
        }

        pg_cursor.execute(
            f"SELECT {primary_key} FROM {table}"
        )
        neon_ids = {
            row[0] for row in pg_cursor.fetchall()
        }

        missing = sqlite_ids - neon_ids
        existing = sqlite_ids & neon_ids

        print("SQLite records:", len(sqlite_ids))
        print("Neon records:", len(neon_ids))
        print("Already present:", len(existing))
        print("Missing in Neon:", len(missing))
        print("Missing IDs:", sorted(missing))

finally:
    sqlite_cursor.close()
    sqlite_conn.close()

    pg_cursor.close()
    pg_conn.close()
