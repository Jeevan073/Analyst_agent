
from rag.retrieval_pipeline import RetrievalPipeline

pipeline = RetrievalPipeline(domain="real_estate")

questions = [
    "What are nominal and real house price indices?",
    "What methods and topics are used in property valuation?",
    "How is rental yield calculated?",
    "How can property sales performance be analysed?",
    "What are important property management metrics?",
    "What are the important real estate KPIs and their formulas?"
]

for question in questions:
    print("\n" + "=" * 80)
    print("QUESTION:", question)

    results = pipeline.retrieve(question, n_results=3)

    for i, result in enumerate(results, 1):
        metadata = result.get("metadata", {})

        print(f"\nResult {i}")
        print("Source:", metadata.get("source", "Unknown"))
        print("Domain:", metadata.get("domain", "Unknown"))
        print("Distance:", round(result.get("distance", 0), 4))
        print("Content:", result.get("text", "")[:350])
