
from pathlib import Path


SUPPORTED_EXTENSIONS = {".txt", ".md"}


def load_document(file_path: str) -> dict:
    """
    Load a TXT or Markdown document.

    Returns:
        Dictionary containing document text and metadata.
    """
    path = Path(file_path)

    if not path.exists():
        raise FileNotFoundError(f"Document not found: {file_path}")

    if path.suffix.lower() not in SUPPORTED_EXTENSIONS:
        raise ValueError(
            f"Unsupported file type: {path.suffix}. "
            "Supported formats: TXT, Markdown."
        )

    text = path.read_text(encoding="utf-8-sig").strip()

    if not text:
        raise ValueError("Document is empty.")

    return {
        "text": text,
        "metadata": {
            "source": path.name,
            "file_path": str(path.resolve()),
            "file_type": path.suffix.lower(),
        },
    }
