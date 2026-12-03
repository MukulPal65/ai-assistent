import json
import math
import requests

THRESHOLD = 0.5

def embed(texts):
    r = requests.post(
        "http://localhost:11434/api/embed",
        json={
            "model": "nomic-embed-text",
            "input": texts,
            "keep_alive": 0,
        },
    )
    r.raise_for_status()
    return r.json()["embeddings"]

def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb)

def chunk_text(text, size=500, overlap=100):
    chunks = []
    start = 0
    while start < len(text):
        piece = text[start:start + size].strip()
        if piece:
            chunks.append({"text": piece, "start": start})
        if start + size >= len(text):
            break
        start += size - overlap
    return chunks

def build_index(path, out="index.json"):
    with open(path, encoding="utf-8") as f:
        text = f.read()
    chunks = chunk_text(text)
    vectors = embed([c["text"] for c in chunks])
    for c, v in zip(chunks, vectors):
        c["source"] = path
        c["vector"] = v
    with open(out, "w", encoding="utf-8") as f:
        json.dump(chunks, f)
    print("indexed", len(chunks), "chunks from", path)

def search(query, k=3, index_path="index.json"):
    with open(index_path, encoding="utf-8") as f:
        chunks = json.load(f)
    qvec = embed([query])[0]
    scored = [(cosine(qvec, c["vector"]), c) for c in chunks]
    scored.sort(key=lambda p: p[0], reverse=True)
    return scored[:k]

if __name__ == "__main__":
    build_index("study.txt")
    while True:
        q = input("\nAsk about your notes (or type quit): ")
        if q.strip().lower() == "quit":
            break
        results = search(q)
        if results[0][0] < THRESHOLD:
            print("Not in my notes.")
            continue
        for score, c in results:
            print(round(score, 3), c["source"], "@", c["start"])
            print("   ", c["text"][:120].replace("\n", " "), "...")