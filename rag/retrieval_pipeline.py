
from pathlib import Path

from rag.document_loader import load_document
from rag.text_chunker import split_text
from rag.embedding_service import (
    generate_embedding,
    generate_embeddings,
)
from rag.vector_store import VectorStore


class RetrievalPipeline:
    def __init__(self, db_path=None):
        self.vector_store = (
            VectorStore(db_path=db_path)
            if db_path
            else VectorStore()
        )

    def index_document(self, file_path: str) -> list[str]:
        """Load, chunk, embed and store a document."""

        document = load_document(file_path)

        chunks = split_text(document["text"])

        embeddings = generate_embeddings(chunks)

        metadatas = [
            {
                **document["metadata"],
                "chunk_index": index,
            }
            for index in range(len(chunks))
        ]

        return self.vector_store.add_documents(
            chunks=chunks,
            embeddings=embeddings,
            metadatas=metadatas,
        )

    def retrieve(
        self,
        query: str,
        n_results: int = 3,
    ) -> list[dict]:
        """Retrieve relevant document chunks for a question."""

        if not query or not query.strip():
            raise ValueError("Query cannot be empty.")

        query_embedding = generate_embedding(query)

        return self.vector_store.search(
            query_embedding=query_embedding,
            n_results=n_results,
        )
