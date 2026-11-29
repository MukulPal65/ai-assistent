import requests

def ask(prompt):
    response = requests.post(
        "http://localhost:11434/api/generate",
        json={
            "model": "llama3.2:1b",
            "prompt": prompt,
            "stream": False,
        },
    )
    data = response.json()
    return data["response"]

question = input("Ask a question: ")
print(ask(question))