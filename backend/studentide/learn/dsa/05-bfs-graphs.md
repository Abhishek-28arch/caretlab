---
title: Breadth-First Search (BFS)
summary: Traverse graphs level by level using a queue to find shortest paths.
---
BFS uses `collections.deque` and a `visited` set to explore neighbors in order of distance from the start node.

```python
from collections import deque

graph = {0: [1, 2], 1: [3], 2: [3], 3: []}
q = deque([0])
seen = {0}
order = []
while q:
    node = q.popleft()
    order.append(node)
    for nxt in graph[node]:
        if nxt not in seen:
            seen.add(nxt)
            q.append(nxt)
print(order)
```

## Exercise

Given `n` nodes (`0..n-1`) and `m` undirected edges, print the BFS visit order starting from node `0` (visiting neighbors in sorted order).

```python starter
from collections import deque
n, m = map(int, input().split())
adj = [[] for _ in range(n)]
for _ in range(m):
    u, v = map(int, input().split())
    adj[u].append(v)
    adj[v].append(u)
print(0)
```

```python solution
from collections import deque
n, m = map(int, input().split())
adj = [[] for _ in range(n)]
for _ in range(m):
    u, v = map(int, input().split())
    adj[u].append(v)
    adj[v].append(u)
for row in adj:
    row.sort()
q = deque([0])
seen = {0}
out = []
while q:
    cur = q.popleft()
    out.append(str(cur))
    for nxt in adj[cur]:
        if nxt not in seen:
            seen.add(nxt)
            q.append(nxt)
print(" ".join(out))
```

```input
4 4
0 1
0 2
1 3
2 3
```

```tests
{"name": "bfs", "stdin": "4 4\n0 1\n0 2\n1 3\n2 3", "expected": "0 1 2 3"}
```
