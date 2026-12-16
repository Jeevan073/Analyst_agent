from app.storage.database import get_connection

connection = get_connection()
cursor = connection.cursor()

try:
    cursor.execute("""
        SELECT table_name, column_name, data_type,
               is_nullable, column_default
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name IN ('sessions', 'session_messages')
        ORDER BY table_name, ordinal_position
    """)

    for row in cursor.fetchall():
        print(row)

finally:
    cursor.close()
    connection.close()