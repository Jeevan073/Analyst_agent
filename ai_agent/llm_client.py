
import ollama


MODEL_NAME = "qwen3.5:4b"


def generate_response(
    prompt: str,
    system_prompt: str = "You are an AI Data Analyst Agent."
) -> str:
    """
    Generate a response using the locally running Ollama model.

    Args:
        prompt: User or agent prompt.
        system_prompt: Instructions defining the model's role.

    Returns:
        Generated text response.
    """

    if not prompt or not prompt.strip():
        raise ValueError("Prompt cannot be empty.")

    try:
        response = ollama.chat(
            model=MODEL_NAME,
            messages=[
                {
                    "role": "system",
                    "content": system_prompt
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            options={
                "temperature": 0.2
            }
        )

        return response["message"]["content"].strip()

    except ollama.ResponseError as error:
        raise RuntimeError(
            f"Ollama model error: {error}"
        ) from error

    except Exception as error:
        raise RuntimeError(
            f"Could not connect to Ollama: {error}"
        ) from error
