
import os
from pathlib import Path

from dotenv import load_dotenv

# Load environment variables from backend/.env
BACKEND_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_DIR / ".env")

DATABASE_URL = os.getenv("DATABASE_URL")


def get_database_url():
    if not DATABASE_URL:
        raise RuntimeError(
            "DATABASE_URL is missing. "
            "Please configure it in backend/.env"
        )

    return DATABASE_URL
