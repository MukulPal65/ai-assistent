import csv
import json
import os
import time
import urllib.parse

import requests

API = "http://localhost:5000"
HERE = os.path.dirname(os.path.abspath(__file__))

# (question, is the answer in study.txt?)
QUESTIONS = [
    ("What is a DBMS?", True),
    ("Give examples of DBMS software.", True),
    ("What are the components of a DBMS?", True),
    ("What is data redundancy?", True),
    ("Which database models are there?", True),
    ("What does SQL stand for?", True),
    ("What are the categories of SQL commands?", True),
    ("Where is a DBMS used?", True),
    ("What is normalization?", False),
    ("What is a primary key?", False),
    ("Explain the ACID properties.", False),
    ("Who invented the relational model?", False),
]

with open(os.path.join(HERE, "..", "server", "register.json"), encoding="utf-8") as f:
    creds = json.load(f)

r = requests.post(f"{API}/api/auth/login", json=creds)
r.raise_for_status()
headers = {"Authorization": f"Bearer {r.json()['token']}"}

rows = []
for i, (q, in_notes) in enumerate(QUESTIONS, start=1):
    print(f"\n[{i}/{len(QUESTIONS)}] {q}")
    t0 = time.time()
    try:
        resp = requests.post(
            f"{API}/api/chat",
            headers=headers,
            json={"message": q, "useNotes": True},
            timeout=300,
        )
    except requests.RequestException as e:
        print("   request failed:", e)
        continue
    seconds = round(time.time() - t0)
    if not resp.ok:
        print("   server error:", resp.status_code, resp.text[:200])
        continue

    answer = resp.text.strip()
    try:
        sources = json.loads(urllib.parse.unquote(resp.headers.get("X-Sources", "[]")))
    except ValueError:
        sources = []

    refused = answer.lower().startswith("not in my notes")
    no_answer = answer.lower().startswith("i found passages")
    if in_notes:
        behaved_ok = not (refused or no_answer)
    else:
        behaved_ok = refused

    print("   in notes:", in_notes, "| refused:", refused, "| no_answer:", no_answer,
          "| behaved ok:", behaved_ok, f"| {seconds}s")
    print("   answer:", answer[:300].replace("\n", " "))
    print("   sources:", [(s["start"], s["score"]) for s in sources])

    rows.append({
        "question": q,
        "in_notes": in_notes,
        "refused": refused,
        "no_answer": no_answer,
        "behaved_ok": behaved_ok,
        "seconds": seconds,
        "sources": " ".join(f"@{s['start']}({s['score']})" for s in sources),
        "answer": answer,
        "answer_correct": "",
        "citation_ok": "",
    })

if rows:
    out = os.path.join(HERE, "eval_results.csv")
    with open(out, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)

    asked_in = [x for x in rows if x["in_notes"]]
    asked_out = [x for x in rows if not x["in_notes"]]
    print("\n==== SUMMARY ====")
    print("Answerable questions answered (did not refuse):",
          sum(1 for x in asked_in if not x["refused"] and not x["no_answer"]), "of", len(asked_in))
    print("Unanswerable questions refused:",
          sum(1 for x in asked_out if x["refused"]), "of", len(asked_out))
    print("Answers the system could not write (no_answer):",
          sum(1 for x in rows if x["no_answer"]))
    print("Saved:", out)
    print("Now open the CSV and fill answer_correct and citation_ok by hand.")