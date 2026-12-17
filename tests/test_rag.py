
from pathlib import Path

from rag.vector_store import VectorStore
import pytest

from unittest.mock import patch

from rag.retrieval_pipeline import RetrievalPipeline
from rag.answer_generator import generate_rag_answer
from rag.document_loader import load_document
from rag.text_chunker import split_text
from unittest.mock import patch

from rag.embedding_service import (
    generate_embedding,
    generate_embeddings,
)


# -------------------------------
# Document Loader Tests
# -------------------------------

def test_load_markdown_document():
    file_path = (
        Path(__file__).parent.parent
        / "rag"
        / "knowledge_base"
        / "business_glossary.md"
    )

    document = load_document(str(file_path))

    assert "Sales" in document["text"]
    assert document["metadata"]["source"] == "business_glossary.md"
    assert document["metadata"]["file_type"] == ".md"


# -------------------------------
# Text Chunker Tests
# -------------------------------

def test_split_text_creates_multiple_chunks():
    text = "This is a sample sentence. " * 50

    chunks = split_text(
        text,
        chunk_size=100,
        chunk_overlap=20
    )

    assert len(chunks) > 1
    assert all(chunks)
    assert all(len(chunk) <= 100 for chunk in chunks)


def test_split_text_rejects_empty_text():
    with pytest.raises(ValueError):
        split_text("")


def test_split_text_rejects_invalid_chunk_size():
    with pytest.raises(ValueError):
        split_text("Hello world", chunk_size=0)


def test_split_text_rejects_invalid_overlap():
    with pytest.raises(ValueError):
        split_text(
            "Hello world",
            chunk_size=100,
            chunk_overlap=100
        )

def test_generate_embedding_success():
    fake_embedding = [0.1, 0.2, 0.3]

    with patch("rag.embedding_service.requests.post") as mock_post:
        mock_post.return_value.json.return_value = {
            "embedding": fake_embedding
        }
        mock_post.return_value.raise_for_status.return_value = None

        result = generate_embedding("Profit means revenue minus expenses")

    assert result == fake_embedding


def test_generate_embedding_rejects_empty_text():
    with pytest.raises(ValueError):
        generate_embedding("")


def test_generate_embeddings_success():
    fake_embedding = [0.1, 0.2, 0.3]

    with patch(
        "rag.embedding_service.generate_embedding",
        return_value=fake_embedding
    ) as mock_generate:
        result = generate_embeddings(["Sales", "Profit"])

    assert result == [fake_embedding, fake_embedding]
    assert mock_generate.call_count == 2


def test_generate_embeddings_rejects_empty_list():
    with pytest.raises(ValueError):
        generate_embeddings([])
def test_vector_store_add_documents(tmp_path):
    store = VectorStore(db_path=tmp_path)

    ids = store.add_documents(
        chunks=["Profit is revenue minus expenses."],
        embeddings=[[0.1, 0.2, 0.3]],
        metadatas=[{"source": "business_glossary.md"}]
    )

    assert len(ids) == 1
    assert store.collection.count() == 1


def test_vector_store_search(tmp_path):
    store = VectorStore(db_path=tmp_path)

    store.add_documents(
        chunks=[
            "Profit is revenue minus expenses.",
            "Sales represent the money earned."
        ],
        embeddings=[
            [0.1, 0.2, 0.3],
            [0.9, 0.8, 0.7]
        ],
        metadatas=[
            {"source": "glossary.md"},
            {"source": "sales.md"}
        ]
    )

    results = store.search(
        query_embedding=[0.1, 0.2, 0.3],
        n_results=1
    )

    assert len(results) == 1
    assert "Profit" in results[0]["text"]
    assert results[0]["metadata"]["source"] == "glossary.md"


def test_vector_store_rejects_mismatched_embeddings(tmp_path):
    store = VectorStore(db_path=tmp_path)

    with pytest.raises(ValueError):
        store.add_documents(
            chunks=["Profit definition"],
            embeddings=[]
        )


def test_vector_store_rejects_empty_query(tmp_path):
    store = VectorStore(db_path=tmp_path)

    with pytest.raises(ValueError):
        store.search(query_embedding=[])


def test_vector_store_returns_empty_when_no_documents(tmp_path):
    store = VectorStore(db_path=tmp_path)

    results = store.search(
        query_embedding=[0.1, 0.2, 0.3]
    )

    assert results == []
def test_index_document(tmp_path):
    document_path = tmp_path / "sample.md"
    document_path.write_text(
        "Profit is revenue minus expenses.",
        encoding="utf-8"
    )

    pipeline = RetrievalPipeline(
        db_path=tmp_path / "chroma"
    )

    fake_embedding = [0.1, 0.2, 0.3]

    with patch(
        "rag.retrieval_pipeline.generate_embeddings",
        return_value=[fake_embedding]
    ):
        ids = pipeline.index_document(str(document_path))

    assert len(ids) == 1
    assert pipeline.vector_store.collection.count() == 1


def test_retrieve_document_chunks(tmp_path):
    pipeline = RetrievalPipeline(
        db_path=tmp_path / "chroma"
    )

    pipeline.vector_store.add_documents(
        chunks=["Profit is revenue minus expenses."],
        embeddings=[[0.1, 0.2, 0.3]],
        metadatas=[{"source": "sample.md"}]
    )

    with patch(
        "rag.retrieval_pipeline.generate_embedding",
        return_value=[0.1, 0.2, 0.3]
    ):
        results = pipeline.retrieve("What is profit?")

    assert len(results) == 1
    assert "Profit" in results[0]["text"]


def test_retrieve_rejects_empty_query(tmp_path):
    pipeline = RetrievalPipeline(
        db_path=tmp_path / "chroma"
    )

    with pytest.raises(ValueError):
        pipeline.retrieve("")

from unittest.mock import patch


def test_generate_rag_answer_success():
    retrieved_chunks = [
        {
            "id": "chunk-001",
            "text": "Profit is the financial gain after accounting for costs.",
            "metadata": {"source": "business_glossary.md"}
        }
    ]

    fake_response = {
        "answer": "Profit is the financial gain after accounting for costs.",
        "source_ids": ["chunk-001"]
    }

    with patch(
        "rag.answer_generator.generate_response",
        return_value=str(fake_response).replace("'", '"')
    ):
        result = generate_rag_answer(
            "What is profit?",
            retrieved_chunks
        )

    assert "Profit" in result["answer"]
    assert result["source_ids"] == ["chunk-001"]


def test_generate_rag_answer_without_context():
    result = generate_rag_answer(
        "What is profit?",
        []
    )

    assert result["source_ids"] == []
    assert "could not find" in result["answer"].lower()


def test_generate_rag_answer_rejects_empty_question():
    with pytest.raises(ValueError):
        generate_rag_answer("", [])


def test_generate_rag_answer_falls_back_to_retrieved_ids():
    retrieved_chunks = [
        {
            "id": "chunk-001",
            "text": "Profit is financial gain.",
            "metadata": {"source": "business_glossary.md"}
        }
    ]

    fake_response = (
        '{"answer": "Profit is financial gain.", '
        '"source_ids": ["unknown-source"]}'
    )

    with patch(
        "rag.answer_generator.generate_response",
        return_value=fake_response
    ):
        result = generate_rag_answer(
            "What is profit?",
            retrieved_chunks
        )

    assert result["answer"] == "Profit is financial gain."
    assert result["source_ids"] == ["chunk-001"]


def test_enterprise_is_a_supported_rag_domain():
    from rag.vector_store import SUPPORTED_DOMAINS
    from ai_agent.agent import get_rag_domain

    assert "enterprise" in SUPPORTED_DOMAINS
    assert get_rag_domain("enterprise") == "enterprise"


def test_real_estate_domain_is_supported_by_agent_contract_and_rag():
    from ai_agent.agent import get_rag_domain
    from ai_agent.contracts import AgentRequest, Domain

    request = AgentRequest(
        question="What affects property prices?",
        dataset_id="property_001",
        domain=Domain.REAL_ESTATE,
    )

    assert request.domain == Domain.REAL_ESTATE
    assert get_rag_domain(request.domain) == "real_estate"
