
import sqlite3
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2]
DATABASE_PATH = BASE_DIR / "storage" / "datasets.db"


def get_connection():
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_database():
    with get_connection() as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS datasets (
                dataset_id TEXT PRIMARY KEY,
                original_filename TEXT NOT NULL,
                stored_filename TEXT NOT NULL,
                file_format TEXT NOT NULL,
                file_size INTEGER NOT NULL,
                file_path TEXT NOT NULL,
                uploaded_at TEXT NOT NULL
            )
        """)


def register_dataset(metadata):
    with get_connection() as connection:
        connection.execute("""
            INSERT INTO datasets (
                dataset_id,
                original_filename,
                stored_filename,
                file_format,
                file_size,
                file_path,
                uploaded_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (
            metadata["dataset_id"],
            metadata["original_filename"],
            metadata["stored_filename"],
            metadata["file_format"],
            metadata["file_size"],
            metadata["file_path"],
            metadata["uploaded_at"]
        ))

    return metadata


def get_dataset(dataset_id):
    with get_connection() as connection:
        row = connection.execute(
            "SELECT * FROM datasets WHERE dataset_id = ?",
            (dataset_id,)
        ).fetchone()

    return dict(row) if row else None
