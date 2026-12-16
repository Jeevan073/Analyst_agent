
import sqlite3
from pathlib import Path

from app.storage.database import get_connection


SQLITE_DB = Path("storage/datasets.db")

TABLES = {
    "datasets": "dataset_id",
    "dataset_domains": "dataset_id",
    "cleaning_runs": "cleaned_id",
    "exports": "export_id",
    "sessions": "session_id",
    "session_messages": "message_id",
}

sqlite_connection = sqlite3.connect(SQLITE_DB)
sqlite_connection.row_factory = sqlite3.Row

neon_connection = get_connection()
neon_cursor = neon_connection.cursor()

try:
    total_missing = 0
    missing_records = {}

    print("\n========== MIGRATION PREVIEW ==========")

    for table, primary_key in TABLES.items():
        sqlite_cursor = sqlite_connection.cursor()

        sqlite_cursor.execute(f"SELECT * FROM {table}")
        sqlite_rows = [
            dict(row) for row in sqlite_cursor.fetchall()
        ]

        neon_cursor.execute(
            f"SELECT {primary_key} FROM {table}"
        )
        neon_ids = {
            row[0] for row in neon_cursor.fetchall()
        }

        missing = [
            row for row in sqlite_rows
            if row[primary_key] not in neon_ids
        ]

        missing_records[table] = missing
        total_missing += len(missing)

        print(f"\nTable: {table}")
        print(f"SQLite records: {len(sqlite_rows)}")
        print(f"Neon records: {len(neon_ids)}")
        print(f"Records to migrate: {len(missing)}")

    print("\n========== FOREIGN KEY CHECK ==========")

    neon_cursor.execute("SELECT session_id FROM sessions")
    neon_session_ids = {
        row[0] for row in neon_cursor.fetchall()
    }

    pending_session_ids = {
        row["session_id"]
        for row in missing_records["sessions"]
    }

    available_session_ids = neon_session_ids | pending_session_ids

    orphan_messages = [
        row
        for row in missing_records["session_messages"]
        if row["session_id"] not in available_session_ids
    ]

    print(
        "Messages with missing parent sessions:",
        len(orphan_messages)
    )

    print("\n========== SUMMARY ==========")
    print("Total records to migrate:", total_missing)
    print("This script did not insert or modify any records.")

finally:
    neon_cursor.close()
    neon_connection.close()
    sqlite_connection.close()
