"""Sweep chunk size (450, 600, 800) x similarity threshold (0.40..0.60).

Uses the exact `chunkText` implementation from `server/utils/rag.js` via Node
and embeds chunks/questions once per chunk size via local Ollama
(`nomic-embed-text`) so all thresholds can be scored quickly without extra
chat-model calls.

Usage:
  .venv\\Scripts\\python.exe experiments\\sweep.py
  .venv\\Scripts\\python.exe experiments\\sweep.py --chunk-sizes 450 600 800 --thresholds 0.4 0.45 0.5 0.55 0.6
"""

import argparse
import csv
import json
import math
import os
import subprocess
import sys

import requests

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OLLAMA = "http://localhost:11434"

SET1_QUESTIONS = [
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


def load_questions():
    questions = [(q, in_notes, "set1") for q, in_notes in SET1_QUESTIONS]
    q2_path = os.path.join(HERE, "questions2.json")
    if os.path.exists(q2_path):
        with open(q2_path, encoding="utf-8") as f:
            for item in json.load(f):
                questions.append((item["q"], bool(item["in_notes"]), "set2"))
    return questions


def node_chunk_text(notes_path, max_len):
    script = (
        "const fs=require('fs');"
        "const {chunkText}=require('./server/utils/rag');"
        "const txt=fs.readFileSync(process.argv[1],'utf8');"
        "console.log(JSON.stringify(chunkText(txt, Number(process.argv[2]))));"
    )
    proc = subprocess.run(
        ["node", "-e", script, notes_path, str(max_len)],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=True,
    )
    return json.loads(proc.stdout)


def embed(texts):
    r = requests.post(
        f"{OLLAMA}/api/embed",
        json={"model": "nomic-embed-text", "input": texts, "keep_alive": 0},
        timeout=120,
    )
    r.raise_for_status()
    return r.json()["embeddings"]


def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if na and nb else 0.0


def evaluate_threshold(scored_questions, threshold):
    ans_ok = ans_total = ref_ok = ref_total = 0
    for item in scored_questions:
        passed = item["top_score"] >= threshold
        if item["in_notes"]:
            ans_total += 1
            if passed:
                ans_ok += 1
        else:
            ref_total += 1
            if not passed:
                ref_ok += 1
    total = ans_total + ref_total
    overall = (ans_ok + ref_ok) / total if total else 0.0
    return {
        "ans_ok": ans_ok,
        "ans_total": ans_total,
        "ref_ok": ref_ok,
        "ref_total": ref_total,
        "gate_acc": round(overall, 3),
    }


def main():
    parser = argparse.ArgumentParser(description="Sweep chunk size and similarity threshold")
    parser.add_argument("--notes", default=os.path.join(ROOT, "study.txt"))
    parser.add_argument("--chunk-sizes", type=int, nargs="+", default=[450, 600, 800])
    parser.add_argument(
        "--thresholds",
        type=float,
        nargs="+",
        default=[0.40, 0.45, 0.50, 0.55, 0.60],
    )
    args = parser.parse_args()

    questions = load_questions()
    try:
        q_vecs = embed([q for q, _, _ in questions])
    except requests.RequestException as e:
        print(f"Could not reach Ollama at {OLLAMA}: {e}", file=sys.stderr)
        raise SystemExit(1)

    rows = []
    for size in args.chunk_sizes:
        chunks = node_chunk_text(args.notes, size)
        c_vecs = []
        for i in range(0, len(chunks), 8):
            c_vecs.extend(embed([c["text"] for c in chunks[i : i + 8]]))

        scored_questions = []
        for (q, in_notes, qset), qv in zip(questions, q_vecs):
            top = max((cosine(qv, cv) for cv in c_vecs), default=0.0)
            scored_questions.append(
                {"q": q, "in_notes": in_notes, "set": qset, "top_score": top}
            )

        in_scores = [x["top_score"] for x in scored_questions if x["in_notes"]]
        out_scores = [x["top_score"] for x in scored_questions if not x["in_notes"]]
        print(
            f"\nChunk size {size} ({len(chunks)} chunks): "
            f"answerable [{min(in_scores):.3f}..{max(in_scores):.3f}], "
            f"unanswerable [{min(out_scores):.3f}..{max(out_scores):.3f}]"
        )

        for th in args.thresholds:
            m = evaluate_threshold(scored_questions, th)
            row = {
                "chunk_size": size,
                "chunks": len(chunks),
                "threshold": th,
                **m,
            }
            rows.append(row)
            print(
                f"  th={th:.2f} -> answerable passed {m['ans_ok']}/{m['ans_total']}, "
                f"unanswerable refused {m['ref_ok']}/{m['ref_total']}, "
                f"gate accuracy {m['gate_acc']:.3f}"
            )

    csv_out = os.path.join(HERE, "sweep_results.csv")
    with open(csv_out, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)

    md_out = os.path.join(HERE, "sweep_summary.md")
    with open(md_out, "w", encoding="utf-8") as f:
        f.write("# Chunk Size x Similarity Threshold Sweep\n\n")
        f.write("| Chunk Size | Chunks | Threshold | Answerable Passed | Unanswerable Refused | Gate Accuracy |\n")
        f.write("|---|---|---|---|---|---|\n")
        for r in rows:
            f.write(
                f"| {r['chunk_size']} | {r['chunks']} | {r['threshold']:.2f} | "
                f"{r['ans_ok']}/{r['ans_total']} | {r['ref_ok']}/{r['ref_total']} | {r['gate_acc']:.3f} |\n"
            )

    print(f"\nSaved: {csv_out} and {md_out}")


if __name__ == "__main__":
    main()
