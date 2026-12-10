import ollama

response = ollama.chat(
    model="qwen3.5:4b",
    messages=[
        {
            "role": "user",
            "content": 'Return exactly this JSON: {"intent":"aggregate","operation":"sum"}'
        }
    ],
    format="json"
)

print(repr(response["message"]["content"]))
