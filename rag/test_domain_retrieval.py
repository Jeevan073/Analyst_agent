
from rag.retrieval_pipeline import RetrievalPipeline


TESTS = {
    "business_sales": "How is gross profit margin calculated?",
    "healthcare": "What is patient length of stay?",
    "education": "What is student attendance rate?",
    "hr_workforce": "What does employee attrition mean?",
    "real_estate": "What factors influence property valuation?",
}


def main():
    for domain, question in TESTS.items():
        print("\n" + "=" * 65)
        print(f"DOMAIN: {domain}")
        print(f"QUESTION: {question}")
        print("=" * 65)

        pipeline = RetrievalPipeline(domain=domain)
        results = pipeline.retrieve(question, n_results=3)

        if not results:
            print("No results found.")
            continue

        for index, result in enumerate(results, start=1):
            print(f"\nRESULT {index}")
            print("Source:", result["metadata"].get("source"))
            print("Distance:", result["distance"])
            print("Text:", result["text"][:600])


if __name__ == "__main__":
    main()
