import math

tokens = ["the", "cat", "sat", "down"]

# one tiny made-up vector (2 numbers) per token
vecs = {
    "the":  [1.0, 0.0],
    "cat":  [0.0, 1.0],
    "sat":  [1.0, 1.0],
    "down": [0.5, 0.0],
}
x = [vecs[t] for t in tokens]

def dot(a, b):
    return sum(p * q for p, q in zip(a, b))

def softmax(scores):
    exps = [math.exp(s) for s in scores]
    total = sum(exps)
    return [e / total for e in exps]

def attend(x):
    out = []
    for i in range(len(x)):
        # token i may look at tokens 0..i only (no peeking ahead)
        scores = [dot(x[i], x[j]) for j in range(i + 1)]
        weights = softmax(scores)
        mixed = [sum(w * x[j][d] for j, w in enumerate(weights)) for d in range(2)]
        out.append((weights, mixed))
    return out

for t, (w, m) in zip(tokens, attend(x)):
    print(t, [round(v, 2) for v in w], [round(v, 2) for v in m])