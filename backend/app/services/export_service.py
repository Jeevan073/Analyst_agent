
from pathlib import Path
from uuid import uuid4
import json

import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

from reportlab.lib.pagesizes import A4
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle
)
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet


BASE_DIR = Path(__file__).resolve().parents[2]
EXPORT_DIR = BASE_DIR / "exports"
EXPORT_DIR.mkdir(parents=True, exist_ok=True)


def create_export_id():
    return "exp_" + uuid4().hex


def export_table(data, file_format="csv"):
    export_id = create_export_id()

    df = pd.DataFrame(data)

    if df.empty:
        raise ValueError("No table data provided")

    if file_format == "csv":
        file_path = EXPORT_DIR / f"{export_id}.csv"
        df.to_csv(file_path, index=False)

    elif file_format in ("xlsx", "excel"):
        file_path = EXPORT_DIR / f"{export_id}.xlsx"
        df.to_excel(file_path, index=False)

    else:
        raise ValueError("Supported table formats: csv, xlsx")

    return {
        "export_id": export_id,
        "filename": file_path.name,
        "file_path": str(file_path),
        "format": file_format
    }


def export_chart(data, x_column, y_column, title="Analytics Chart"):
    export_id = create_export_id()
    df = pd.DataFrame(data)

    if x_column not in df.columns or y_column not in df.columns:
        raise ValueError("Chart columns not found in data")

    file_path = EXPORT_DIR / f"{export_id}.png"

    plt.figure(figsize=(9, 5))
    plt.bar(df[x_column].astype(str), df[y_column])
    plt.title(title)
    plt.xlabel(x_column)
    plt.ylabel(y_column)
    plt.xticks(rotation=30, ha="right")
    plt.tight_layout()
    plt.savefig(file_path, dpi=150)
    plt.close()

    return {
        "export_id": export_id,
        "filename": file_path.name,
        "file_path": str(file_path),
        "format": "png"
    }


def export_pdf(title, content, file_type="report"):
    export_id = create_export_id()
    file_path = EXPORT_DIR / f"{export_id}.pdf"

    document = SimpleDocTemplate(str(file_path), pagesize=A4)
    styles = getSampleStyleSheet()
    elements = []

    elements.append(Paragraph(title, styles["Title"]))
    elements.append(Spacer(1, 20))

    for item in content:
        if isinstance(item, dict) and "table" in item:
            table_data = item["table"]

            if table_data:
                table = Table(table_data, repeatRows=1)
                table.setStyle(TableStyle([
                    ("BACKGROUND", (0, 0), (-1, 0), colors.lightgrey),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                    ("PADDING", (0, 0), (-1, -1), 6),
                ]))
                elements.append(table)
                elements.append(Spacer(1, 12))
        else:
            elements.append(
                Paragraph(str(item), styles["BodyText"])
            )
            elements.append(Spacer(1, 10))

    document.build(elements)

    return {
        "export_id": export_id,
        "filename": file_path.name,
        "file_path": str(file_path),
        "format": "pdf",
        "type": file_type
    }


def export_dashboard(data):
    content = [
        {"table": data.get("table", [])},
        data.get("summary", "Dashboard export")
    ]

    return export_pdf(
        title=data.get("title", "Analytics Dashboard"),
        content=content,
        file_type="dashboard"
    )


def export_report(data):
    content = [
        data.get("summary", "Analytics Report"),
        {"table": data.get("table", [])},
    ]

    content.extend(data.get("sections", []))

    return export_pdf(
        title=data.get("title", "Analytics Report"),
        content=content,
        file_type="report"
    )
