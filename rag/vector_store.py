
from pathlib import Path
from uuid import uuid4

import chromadb


DEFAULT_DB_PATH = Path(__file__).parent / "storage" / "chroma_db"
COLLECTION_NAME = "business_knowledge"


class VectorStore:
    def __init__(self, db_path: str | Path = DEFAULT_DB_PATH):
        """Initialize a persistent ChromaDB vector store."""

        self.client = chromadb.PersistentClient(
            path=str(db_path)
        )

        self.collection = self.client.get_or_create_collection(
            name=COLLECTION_NAME,
            metadata={"hnsw:space": "cosine"}
        )

    def add_documents(
        self,
        chunks: list[str],
        embeddings: list[list[float]],
        metadatas: list[dict] | None = None,
        ids: list[str] | None = None,
    ) -> list[str]:
        """Store document chunks, embeddings and metadata."""

        if not chunks:
            raise ValueError("Chunks cannot be empty.")

        if len(chunks) != len(embeddings):
            raise ValueError(
                "Number of chunks and embeddings must match."
            )

        if any(not chunk.strip() for chunk in chunks):
            raise ValueError("Chunks cannot contain empty text.")

        if any(not embedding for embedding in embeddings):
            raise ValueError("Embeddings cannot be empty.")

        if metadatas is None:
            metadatas = [{"source": "unknown"} for _ in chunks]

        if len(metadatas) != len(chunks):
            raise ValueError(
                "Number of metadata entries must match chunks."
            )

        if ids is None:
            ids = [str(uuid4()) for _ in chunks]

        if len(ids) != len(chunks):
            raise ValueError(
                "Number of IDs must match chunks."
            )

        self.collection.upsert(
            ids=ids,
            documents=chunks,
            embeddings=embeddings,
            metadatas=metadatas
        )

        return ids

    def search(
        self,
        query_embedding: list[float],
        n_results: int = 3
    ) -> list[dict]:
        """Retrieve the most relevant document chunks."""

        if not query_embedding:
            raise ValueError("Query embedding cannot be empty.")

        if n_results <= 0:
            raise ValueError("n_results must be greater than zero.")

        total_documents = self.collection.count()

        if total_documents == 0:
            return []

        results = self.collection.query(
            query_embeddings=[query_embedding],
            n_results=min(n_results, total_documents),
            include=[
                "documents",
                "metadatas",
                "distances"
            ]
        )

        retrieved = []

        for index, document_id in enumerate(results["ids"][0]):
            retrieved.append({
                "id": document_id,
                "text": results["documents"][0][index],
                "metadata": results["metadatas"][0][index],
                "distance": results["distances"][0][index]
            })

        return retrieved
