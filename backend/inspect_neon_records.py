
from app.storage.database import get_connection

TABLES = {
    "datasets": "dataset_id",
    "dataset_domains": "dataset_id",
    "cleaning_runs": "cleaned_id",
    "exports": "export_id",
    "sessions": "session_id",
    "session_messages": "message_id",
}

connection = get_connection()
cursor = connection.cursor()

try:
    for table, primary_key in TABLES.items():
        print(f"\n{'=' * 50}")
        print(f"TABLE: {table}")
        print("=" * 50)

        cursor.execute(f"SELECT * FROM {table}")
        columns = [col[0] for col in cursor.description]

        for row in cursor.fetchall():
            print(dict(zip(columns, row)))

finally:
    cursor.close()
    connection.close()
