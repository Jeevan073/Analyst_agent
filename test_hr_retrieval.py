
from rag.retrieval_pipeline import RetrievalPipeline

pipeline = RetrievalPipeline(domain="hr_workforce")

questions = [
    "What is employee turnover and why is employee retention important?",
    "How does BLS define hires, job openings and separations?",
    "What is performance management and how are employee objectives evaluated?",
    "What indicators are used to analyse employee wages and working hours?",
    "What is workforce planning and why is it important?",
    "What are the important HR KPIs and how are they calculated?"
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
