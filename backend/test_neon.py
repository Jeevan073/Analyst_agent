
import os
import ssl
from urllib.parse import urlparse, unquote

import pg8000
from dotenv import load_dotenv

load_dotenv()

database_url = os.getenv("DATABASE_URL")

if not database_url:
    raise RuntimeError("DATABASE_URL is missing from .env")

parsed = urlparse(database_url)

try:
    connection = pg8000.connect(
        user=unquote(parsed.username),
        password=unquote(parsed.password),
        host=parsed.hostname,
        port=parsed.port or 5432,
        database=parsed.path.lstrip("/"),
        ssl_context=ssl.create_default_context()
    )

    cursor = connection.cursor()
    cursor.execute("SELECT current_database(), current_user;")

    result = cursor.fetchone()

    print("Neon connected successfully!")
    print("Database:", result[0])
    print("User:", result[1])

    cursor.close()
    connection.close()

except Exception as error:
    print("Neon connection failed:", error)
    raise
