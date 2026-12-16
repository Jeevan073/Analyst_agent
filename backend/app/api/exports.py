
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from app.services.export_service import (
    export_table,
    export_chart,
    export_report,
    export_dashboard,
)
from app.storage.database import get_connection


router = APIRouter(prefix="/api/exports", tags=["Exports"])


def initialize_exports_table():
    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS exports (
                export_id TEXT PRIMARY KEY,
                filename TEXT NOT NULL,
                file_path TEXT NOT NULL,
                file_format TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()


def save_export(export_info: dict):
    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            INSERT INTO exports
            (export_id, filename, file_path, file_format)
            VALUES (%s, %s, %s, %s)
            """,
            (
                export_info["export_id"],
                export_info["filename"],
                export_info["file_path"],
                export_info["format"],
            ),
        )
        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()


def get_export(export_id: str):
    connection = get_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            SELECT export_id, filename, file_path, file_format
            FROM exports
            WHERE export_id = %s
            """,
            (export_id,),
        )

        row = cursor.fetchone()

        if row is None:
            return None

        columns = [column[0] for column in cursor.description]
        return dict(zip(columns, row))

    finally:
        cursor.close()
        connection.close()


class TableExportRequest(BaseModel):
    data: list[dict[str, Any]]
    format: str = "csv"


class ChartExportRequest(BaseModel):
    data: list[dict[str, Any]]
    x_column: str
    y_column: str
    title: str = "Analytics Chart"


class ReportExportRequest(BaseModel):
    title: str = "Analytics Report"
    summary: str = "Analytics Report"
    table: list[list[Any]] = Field(default_factory=list)
    sections: list[str] = Field(default_factory=list)


class DashboardExportRequest(BaseModel):
    title: str = "Analytics Dashboard"
    summary: str = "Dashboard export"
    table: list[list[Any]] = Field(default_factory=list)


def register_and_return(export_info: dict):
    save_export(export_info)

    return {
        "message": "Export generated successfully",
        "export_id": export_info["export_id"],
        "filename": export_info["filename"],
        "format": export_info["format"],
        "download_url": (
            f"/api/exports/{export_info['export_id']}/download"
        ),
    }


@router.post("/table")
def create_table_export(request: TableExportRequest):
    try:
        result = export_table(request.data, request.format.lower())
        return register_and_return(result)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


@router.post("/chart")
def create_chart_export(request: ChartExportRequest):
    try:
        result = export_chart(
            request.data,
            request.x_column,
            request.y_column,
            request.title,
        )
        return register_and_return(result)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


@router.post("/report")
def create_report_export(request: ReportExportRequest):
    try:
        data = request.model_dump()
        result = export_report(data)
        return register_and_return(result)
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


@router.post("/dashboard")
def create_dashboard_export(request: DashboardExportRequest):
    try:
        data = request.model_dump()
        result = export_dashboard(data)
        return register_and_return(result)
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


@router.get("/{export_id}/download")
def download_export(export_id: str):
    record = get_export(export_id)

    if record is None:
        raise HTTPException(
            status_code=404,
            detail="Export not found",
        )

    file_path = Path(record["file_path"])

    if not file_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Export file not found",
        )

    return FileResponse(
        path=str(file_path),
        filename=record["filename"],
        media_type="application/octet-stream",
    )


#initialize_exports_table()
