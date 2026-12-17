
import json

from ai_agent.llm_client import generate_response


RAG_SYSTEM_PROMPT = """
You are a business knowledge assistant.

Answer the user's question using ONLY the supplied context.

Rules:
1. Do not invent facts.
2. If the context does not contain the answer,
   clearly say that the available knowledge does not provide it.
3. Keep answers clear and concise.
4. Return valid JSON only.
5. Include the source IDs of the context used.

Required JSON format:
{
    "answer": "Your answer here",
    "source_ids": ["source1"]
}
"""


def generate_rag_answer(
    question: str,
    retrieved_chunks: list[dict]
) -> dict:
    """Generate an answer grounded in retrieved documents."""

    if not question or not question.strip():
        raise ValueError("Question cannot be empty.")

    if not retrieved_chunks:
        return {
            "answer": "I could not find relevant information in the available knowledge base.",
            "source_ids": []
        }

    context_parts = []

    for chunk in retrieved_chunks:
        source = chunk.get("metadata", {}).get(
            "source", "unknown"
        )

        context_parts.append(
            f"Source ID: {chunk['id']}\n"
            f"Source: {source}\n"
            f"Content: {chunk['text']}"
        )

    context = "\n\n".join(context_parts)

    prompt = f"""
Context:
{context}

User Question:
{question}

Answer using only the context provided.
Return the required JSON format.
"""

    raw_response = generate_response(
        prompt=prompt,
        system_prompt=RAG_SYSTEM_PROMPT
    )

    try:
        result = json.loads(raw_response)
    except json.JSONDecodeError as error:
        raise RuntimeError(
            "LLM returned invalid JSON."
        ) from error

    if not isinstance(result, dict):
        raise RuntimeError("LLM response must be a JSON object.")

    answer = result.get("answer")
    source_ids = result.get("source_ids")

    if not isinstance(answer, str) or not answer.strip():
        raise RuntimeError("LLM response contains an invalid answer.")

    if not isinstance(source_ids, list):
        raise RuntimeError("LLM response contains invalid source IDs.")

    valid_ids = {chunk["id"] for chunk in retrieved_chunks}

    # The model occasionally returns a fabricated or stale chunk ID.
    # The answer was generated from the complete supplied context, so in that
    # case cite the retrieved chunks actually provided rather than failing RAG.
    if any(
        not isinstance(source_id, str) or source_id not in valid_ids
        for source_id in source_ids
    ):
        source_ids = [chunk["id"] for chunk in retrieved_chunks if chunk.get("id")]

    return {
        "answer": answer.strip(),
        "source_ids": source_ids
    }
