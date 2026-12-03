import torch

x = torch.tensor([
    [1.0, 0.0],   # the
    [0.0, 1.0],   # cat
    [1.0, 1.0],   # sat
    [0.5, 0.0],   # down
])

scores = x @ x.T                      # 4x4 table of dot products
mask = torch.tril(torch.ones(4, 4))   # 1 = allowed to look, 0 = future
scores = scores.masked_fill(mask == 0, float("-inf"))
weights = torch.softmax(scores, dim=-1)
out = weights @ x

print(weights.round(decimals=2))
print(out.round(decimals=2))