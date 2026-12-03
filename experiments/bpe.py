text = "low low low low low lower lower newest newest newest widest widest"

def get_pairs(tokens):
    counts = {}
    for a, b in zip(tokens, tokens[1:]):
        counts[(a, b)] = counts.get((a, b), 0) + 1
    return counts

def merge(tokens, pair, new_token):
    out = []
    i = 0
    while i < len(tokens):
        if i < len(tokens) - 1 and tokens[i] == pair[0] and tokens[i + 1] == pair[1]:
            out.append(new_token)
            i += 2
        else:
            out.append(tokens[i])
            i += 1
    return out

tokens = list(text)
print("start:", len(tokens), "tokens")

for step in range(8):
    counts = get_pairs(tokens)
    best = max(counts, key=counts.get)
    new_token = best[0] + best[1]
    tokens = merge(tokens, best, new_token)
    print("merge", step + 1, best, "->", repr(new_token), "| tokens now:", len(tokens))

print(tokens)