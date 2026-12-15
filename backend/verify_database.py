
from app.storage.database import get_connection

connection = get_connection()

try:
    cursor = connection.cursor()

    cursor.execute("""
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_type = 'BASE TABLE'
        ORDER BY table_name
    """)

    tables = cursor.fetchall()

    print("\nTables available in Neon:")

    for table in tables:
        table_name = table[0]

        cursor.execute(
            f'SELECT COUNT(*) FROM "{table_name}"'
        )

        count = cursor.fetchone()[0]

        print(f"- {table_name}: {count} rows")

    cursor.close()

finally:
    connection.close()
