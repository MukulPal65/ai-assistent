with open("notes.txt") as f:
    text = f.read()

words = text.lower().split()

count = {}
for word in words:
    if word in count:
        count[word] = count[word] + 1
    else:
        count[word] = 1

print(count)
