from app.storage.database import get_connection


def initialize_database():
    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS datasets (
                dataset_id TEXT PRIMARY KEY,
                original_filename TEXT NOT NULL,
                stored_filename TEXT NOT NULL,
                file_format TEXT NOT NULL,
                file_size BIGINT NOT NULL,
                file_path TEXT NOT NULL,
                uploaded_at TEXT NOT NULL
            )
        """)

        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()


def register_dataset(metadata):
    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            INSERT INTO datasets (
                dataset_id,
                original_filename,
                stored_filename,
                file_format,
                file_size,
                file_path,
                uploaded_at
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s)
        """, (
            metadata["dataset_id"],
            metadata["original_filename"],
            metadata["stored_filename"],
            metadata["file_format"],
            metadata["file_size"],
            metadata["file_path"],
            metadata["uploaded_at"]
        ))

        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()

    return metadata


def get_dataset(dataset_id):
    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            "SELECT * FROM datasets WHERE dataset_id = %s",
            (dataset_id,)
        )

        row = cursor.fetchone()

        if row is None:
            return None

        columns = [column[0] for column in cursor.description]

        return dict(zip(columns, row))

    finally:
        cursor.close()
        connection.close()


def list_datasets():
    """Return registered datasets, newest uploads first."""
    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            SELECT
                dataset_id,
                original_filename,
                stored_filename,
                file_format,
                file_size,
                file_path,
                uploaded_at
            FROM datasets
            ORDER BY uploaded_at DESC, dataset_id DESC
        """)

        rows = cursor.fetchall()
        columns = [column[0] for column in cursor.description]
        return [dict(zip(columns, row)) for row in rows]

    finally:
        cursor.close()
        connection.close()


def delete_dataset(dataset_id):
    """Delete a dataset registry record and its dataset-scoped metadata."""
    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            "SELECT * FROM datasets WHERE dataset_id = %s",
            (dataset_id,)
        )
        row = cursor.fetchone()
        if row is None:
            return None

        metadata = dict(zip(
            [column[0] for column in cursor.description],
            row
        ))

        # Remove dataset-scoped records while preserving chat history.
        cursor.execute(
            "DELETE FROM dataset_domains WHERE dataset_id = %s",
            (dataset_id,)
        )
        cursor.execute(
            "DELETE FROM cleaning_runs WHERE cleaned_id = %s OR source_dataset_id = %s",
            (dataset_id, dataset_id)
        )
        cursor.execute(
            "UPDATE sessions SET dataset_id = NULL WHERE dataset_id = %s",
            (dataset_id,)
        )
        cursor.execute(
            "DELETE FROM datasets WHERE dataset_id = %s",
            (dataset_id,)
        )
        connection.commit()
        return metadata

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()
