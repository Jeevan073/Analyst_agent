
from numpy import rint

from rag.retrieval_pipeline import RetrievalPipeline

pipeline = RetrievalPipeline(domain="education")

questions = [
    "How is student performance measured using PISA and reading proficiency?",
    "What is education enrollment and how is education participation measured?",
    "What is the difference between attendance rate and dropout rate?",
    "What are foundational learning outcomes and minimum reading proficiency?",
    "Why are teachers important for effective learning and how can teacher training be measured?",
    "What are common education KPIs and their calculation formulas?",
]

for index, question in enumerate(questions, start=1):
    print("\n" + "=" * 80)
    print(f"TEST {index}: {question}")
    print("=" * 80)

    results = pipeline.retrieve(question, n_results=3)

    for result in results:
        metadata = result.get("metadata", {})

        print("\nSource:", metadata.get("source", "Unknown"))
        print("Domain:", metadata.get("domain", "Unknown"))
        print("Chunk:", metadata.get("chunk_index", "Unknown"))
        print("Distance:", round(result.get("distance", 0), 4))
        print("Content:", result.get("text", "")[:500])
