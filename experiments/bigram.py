import random

text = "the cat sat on the mat. the dog sat on the log. the cat saw the dog."

chars = sorted(set(text))
stoi = {ch: i for i, ch in enumerate(chars)}
itos = {i: ch for ch, i in stoi.items()}
data = [stoi[c] for c in text]

V = len(chars)
counts = [[0] * V for _ in range(V)]
for a, b in zip(data, data[1:]):
    counts[a][b] += 1

def next_probs(i):
    row = counts[i]
    total = sum(row)
    return [c / total for c in row]

print("vocab size:", V)
i = stoi["t"]
probs = next_probs(i)
for j, p in sorted(enumerate(probs), key=lambda x: -x[1])[:3]:
    print(repr(itos[j]), round(p, 2))

def generate(start, n):
    i = stoi[start]
    out = [start]
    for _ in range(n):
        probs = next_probs(i)
        i = random.choices(range(V), weights=probs)[0]
        out.append(itos[i])
    return "".join(out)

random.seed(0)
print(generate("t", 60))

import math

total = 0
n = 0
for a, b in zip(data, data[1:]):
    p = next_probs(a)[b]
    total += -math.log(p)
    n += 1

print("average loss:", round(total / n, 3))
print("random-guess loss:", round(math.log(V), 3))