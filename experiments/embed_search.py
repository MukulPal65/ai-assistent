import math
import requests

def embed(texts):
    r = requests.post(
        "http://localhost:11434/api/embed",
        json={"model": "nomic-embed-text", "input": texts},
    )
    r.raise_for_status()
    return r.json()["embeddings"]

def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb)

docs = [
    "A list in Python stores several items in order.",
    "Photosynthesis lets plants turn sunlight into energy.",
    "A dictionary in Python maps keys to values.",
    "The French Revolution began in 1789.",
    "Plants absorb carbon dioxide and release oxygen.",
]
query = "How do plants make food from light?"

vectors = embed(docs)
qvec = embed([query])[0]
print("vector length:", len(qvec))

scored = sorted(zip(docs, vectors), key=lambda p: cosine(qvec, p[1]), reverse=True)
for doc, vec in scored:
    print(round(cosine(qvec, vec), 3), doc)