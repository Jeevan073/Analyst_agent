
import requests

OLLAMA_URL = "http://localhost:11434/api/embeddings"
EMBEDDING_MODEL = "nomic-embed-text"


def generate_embedding(text: str) -> list[float]:
    """Generate an embedding vector for a single text."""

    if not text or not text.strip():
        raise ValueError("Text cannot be empty.")

    payload = {
        "model": EMBEDDING_MODEL,
        "prompt": text
    }

    try:
        response = requests.post(
            OLLAMA_URL,
            json=payload,
            timeout=60
        )
        response.raise_for_status()

        embedding = response.json().get("embedding")

        if not embedding:
            raise RuntimeError("Ollama returned an empty embedding.")

        return embedding

    except requests.RequestException as exc:
        raise RuntimeError(
            f"Failed to generate embedding: {exc}"
        ) from exc


def generate_embeddings(texts: list[str]) -> list[list[float]]:
    """Generate embeddings for multiple text chunks."""

    if not texts:
        raise ValueError("Text list cannot be empty.")

    return [generate_embedding(text) for text in texts]
