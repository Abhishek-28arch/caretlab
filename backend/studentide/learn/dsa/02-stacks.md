---
title: Stacks & Valid Parentheses
summary: Use a LIFO stack to match brackets in O(n) time.
---
A **stack** pushes items on top (`append`) and pops the most recent item (`pop`). To validate brackets like `({[]})`:

- Push opening brackets `(`, `{`, `[`.
- On a closing bracket, check the stack isn't empty and the top matches.

```python
pairs = {")": "(", "}": "{", "]": "["}
stack = []
for ch in "([])":
    if ch in "({[":
        stack.append(ch)
    elif ch in pairs:
        if not stack or stack.pop() != pairs[ch]:
            print("NO")
            break
else:
    print("YES" if not stack else "NO")
```

## Exercise

Read a bracket string from input and print `YES` if balanced, `NO` otherwise.

```python starter
s = input().strip()
stack = []
print("NO")
```

```python solution
s = input().strip()
pairs = {")": "(", "}": "{", "]": "["}
stack = []
ok = True
for ch in s:
    if ch in "({[":
        stack.append(ch)
    elif ch in pairs:
        if not stack or stack.pop() != pairs[ch]:
            ok = False
            break
print("YES" if ok and not stack else "NO")
```

```input
({[]})
```

```tests
{"name": "balanced", "stdin": "({[]})", "expected": "YES"}
{"name": "unbalanced", "stdin": "([)]", "expected": "NO"}
```
