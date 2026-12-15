
import sqlite3
from pathlib import Path
from datetime import datetime

from app.storage.database import get_connection


SQLITE_DB = Path("storage/datasets.db")

# Explicit insertion order and column lists.
TABLES = [
    ("datasets", "dataset_id", [
        "dataset_id", "original_filename", "stored_filename",
        "file_format", "file_size", "file_path", "uploaded_at"
    ]),
    ("dataset_domains", "dataset_id", [
        "dataset_id", "domain", "detection_method", "updated_at"
    ]),
    ("sessions", "session_id", [
        "session_id", "title", "dataset_id", "created_at"
    ]),
    ("session_messages", "message_id", [
        "message_id", "session_id", "role", "content", "created_at"
    ]),
    ("cleaning_runs", "cleaned_id", [
        "cleaned_id", "source_dataset_id", "file_path",
        "approved_proposals", "created_at"
    ]),
    ("exports", "export_id", [
        "export_id", "filename", "file_path", "file_format",
        "created_at"
    ]),
]

TIMESTAMP_COLUMNS = {"created_at"}


def convert_value(column, value):
    if column in TIMESTAMP_COLUMNS and isinstance(value, str):
        return datetime.fromisoformat(value)
    return value


def main():
    if not SQLITE_DB.exists():
        raise FileNotFoundError(SQLITE_DB)

    sqlite_connection = sqlite3.connect(SQLITE_DB)
    sqlite_connection.row_factory = sqlite3.Row

    neon_connection = get_connection()
    neon_cursor = neon_connection.cursor()

    try:
        total_inserted = 0

        print("\n========== STARTING MIGRATION ==========")

        for table, primary_key, columns in TABLES:
            sqlite_cursor = sqlite_connection.cursor()
            sqlite_cursor.execute(f"SELECT * FROM {table}")

            rows = [
                dict(row) for row in sqlite_cursor.fetchall()
            ]

            placeholders = ", ".join(["%s"] * len(columns))
            column_names = ", ".join(columns)

            sql = (
                f"INSERT INTO {table} ({column_names}) "
                f"VALUES ({placeholders}) "
                f"ON CONFLICT ({primary_key}) DO NOTHING"
            )

            inserted = 0

            for row in rows:
                values = tuple(
                    convert_value(column, row[column])
                    for column in columns
                )

                neon_cursor.execute(sql, values)

                if neon_cursor.rowcount > 0:
                    inserted += 1

            total_inserted += inserted

            print(
                f"{table}: {inserted} inserted "
                f"from {len(rows)} SQLite records"
            )

        neon_connection.commit()

        print("\n========== MIGRATION COMMITTED ==========")
        print("Total inserted:", total_inserted)

    except Exception:
        neon_connection.rollback()
        print("\nMigration failed. Transaction rolled back.")
        raise

    finally:
        neon_cursor.close()
        neon_connection.close()
        sqlite_connection.close()


if __name__ == "__main__":
    main()
