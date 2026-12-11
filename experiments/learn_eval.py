"""Generate quiz and flashcard samples from the running server for manual grading.

Requires the Express server + MongoDB + Ollama to be running, plus
`server/register.json` credentials and uploaded notes. Saves generated items to
`experiments/learn_generated.csv`.
"""

import csv
import json
import os
import requests

API = "http://localhost:5000"
HERE = os.path.dirname(os.path.abspath(__file__))


def main():
    creds_path = os.path.join(HERE, "..", "server", "register.json")
    with open(creds_path, encoding="utf-8") as f:
        creds = json.load(f)

    r = requests.post(f"{API}/api/auth/login", json=creds, timeout=30)
    r.raise_for_status()
    headers = {"Authorization": f"Bearer {r.json()['token']}"}

    rows = []
    for run_idx in range(1, 6):
        q_resp = requests.post(
            f"{API}/api/learn/quiz",
            headers=headers,
            json={"count": 4},
            timeout=300,
        )
        q_resp.raise_for_status()
        for item in q_resp.json().get("items", []):
            rows.append({
                "run": run_idx,
                "kind": "quiz",
                "prompt": item["question"],
                "options": " | ".join(item["options"]),
                "answer": item["answerText"],
                "source": f"{item['source']['source']}@{item['source']['start']}",
                "answerable_from_notes": "",
                "answer_correct": "",
            })

        f_resp = requests.post(
            f"{API}/api/learn/flashcards",
            headers=headers,
            json={"count": 2},
            timeout=300,
        )
        f_resp.raise_for_status()
        for item in f_resp.json().get("items", []):
            rows.append({
                "run": run_idx,
                "kind": "flashcard",
                "prompt": item["front"],
                "options": "",
                "answer": item["back"],
                "source": f"{item['source']['source']}@{item['source']['start']}",
                "answerable_from_notes": "",
                "answer_correct": "",
            })

    out = os.path.join(HERE, "learn_generated.csv")
    if rows:
        with open(out, "w", newline="", encoding="utf-8-sig") as f:
            w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
            w.writeheader()
            w.writerows(rows)
        print(f"Saved {len(rows)} generated items to {out}")


if __name__ == "__main__":
    main()
