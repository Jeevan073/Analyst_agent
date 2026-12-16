
from pathlib import Path
import sys

from rag.retrieval_pipeline import RetrievalPipeline
from rag.vector_store import SUPPORTED_DOMAINS


KNOWLEDGE_BASE = Path(__file__).parent / "knowledge_base"


def index_domain(domain: str):
    if domain not in SUPPORTED_DOMAINS:
        print(f"Unsupported domain: {domain}")
        print(f"Supported domains: {sorted(SUPPORTED_DOMAINS)}")
        return

    domain_path = KNOWLEDGE_BASE / domain

    print(f"\n===== DOMAIN: {domain} =====")

    if not domain_path.exists():
        print(f"Missing folder: {domain_path}")
        return

    pipeline = RetrievalPipeline(domain=domain)
    result = pipeline.index_directory(str(domain_path))

    print("\nDomain summary:")
    print(f"Documents found: {result['documents_found']}")
    print(f"Documents indexed: {result['documents_indexed']}")
    print(f"Chunks indexed: {result['chunks_indexed']}")
    print(f"Errors: {len(result['errors'])}")

    for error in result["errors"]:
        print(error)


def index_all_domains():
    print("\n===== INDEXING ALL DOMAINS =====")

    for domain in sorted(SUPPORTED_DOMAINS):
        index_domain(domain)


if __name__ == "__main__":
    selected_domain = sys.argv[1] if len(sys.argv) > 1 else None

    if selected_domain:
        index_domain(selected_domain)
    else:
        index_all_domains()
