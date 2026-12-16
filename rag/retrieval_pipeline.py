
from pathlib import Path
from hashlib import sha256

from rag.document_loader import load_document
from rag.text_chunker import split_text
from rag.embedding_service import (
    generate_embedding,
    generate_embeddings,
)
from rag.vector_store import VectorStore, SUPPORTED_DOMAINS


class RetrievalPipeline:
    def __init__(self, db_path=None, domain=None):
        if domain is not None and domain not in SUPPORTED_DOMAINS:
            raise ValueError(f"Unsupported domain: {domain}")

        self.domain = domain

        self.vector_store = (
            VectorStore(db_path=db_path, domain=domain)
            if db_path
            else VectorStore(domain=domain)
        )

    def index_document(self, file_path: str) -> list[str]:
        """Load, chunk, embed and store a document."""

        document = load_document(file_path)
        chunks = split_text(document["text"])

        if not chunks:
            raise ValueError("Document produced no chunks.")

        embeddings = generate_embeddings(chunks)

        file_path_resolved = str(Path(file_path).resolve())

        metadatas = [
            {
                **document["metadata"],
                "chunk_index": index,
                **({"domain": self.domain} if self.domain else {}),
            }
            for index in range(len(chunks))
        ]

        # Stable IDs prevent duplicate indexing of unchanged chunks.
        ids = [
            sha256(
                f"{file_path_resolved}:{index}:{chunk}".encode("utf-8")
            ).hexdigest()
            for index, chunk in enumerate(chunks)
        ]

        # Remove old chunks for this document after embeddings succeed.
        existing = self.vector_store.collection.get(
            where={"file_path": file_path_resolved},
            include=[],
        )

        if existing["ids"]:
            self.vector_store.collection.delete(ids=existing["ids"])

        return self.vector_store.add_documents(
            chunks=chunks,
            embeddings=embeddings,
            metadatas=metadatas,
            ids=ids,
        )

    def index_directory(self, directory: str) -> dict:
        """Index all supported documents in a directory."""

        directory_path = Path(directory)

        if not directory_path.exists():
            raise FileNotFoundError(
                f"Knowledge-base directory not found: {directory}"
            )

        if not directory_path.is_dir():
            raise NotADirectoryError(directory)

        files = sorted(
            file for file in directory_path.rglob("*")
            if file.is_file() and file.suffix.lower() in {".md", ".txt"}
        )

        results = {
            "domain": self.domain,
            "documents_found": len(files),
            "documents_indexed": 0,
            "chunks_indexed": 0,
            "errors": [],
        }

        for file in files:
            try:
                ids = self.index_document(str(file))

                results["documents_indexed"] += 1
                results["chunks_indexed"] += len(ids)

                print(
                    f"Indexed: {file.name} "
                    f"({len(ids)} chunks)"
                )

            except Exception as error:
                results["errors"].append({
                    "file": str(file),
                    "error": str(error),
                })

                print(f"Failed: {file.name} - {error}")

        return results

    def retrieve(
        self,
        query: str,
        n_results: int = 3,
    ) -> list[dict]:
        """Retrieve relevant chunks from the selected domain."""

        if not query or not query.strip():
            raise ValueError("Query cannot be empty.")

        query_embedding = generate_embedding(query)

        return self.vector_store.search(
            query_embedding=query_embedding,
            n_results=n_results,
        )
