
import sqlite3
from pathlib import Path

connection = sqlite3.connect("storage/datasets.db")
connection.row_factory = sqlite3.Row

try:
    for table in ["datasets", "cleaning_runs", "exports"]:
        print(f"\n{'=' * 60}")
        print(f"TABLE: {table}")
        print("=" * 60)

        rows = connection.execute(
            f"SELECT * FROM {table}"
        ).fetchall()

        for row in rows:
            record = dict(row)
            print("\nRecord:", record)

            file_path = record.get("file_path")

            if file_path:
                path = Path(file_path)
                print("File exists:", path.exists())
                print("Resolved path:", path.resolve())

finally:
    connection.close()
