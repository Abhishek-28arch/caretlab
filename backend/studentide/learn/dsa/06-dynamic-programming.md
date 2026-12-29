---
title: Dynamic Programming (Climbing Stairs)
summary: Store overlapping subproblem results in a DP table to avoid exponential recursion.
---
If you can climb `1` or `2` steps at a time, `ways[i] = ways[i - 1] + ways[i - 2]`.

```python
n = 5
dp = [0] * (n + 1)
dp[0], dp[1] = 1, 1
for i in range(2, n + 1):
    dp[i] = dp[i - 1] + dp[i - 2]
print(dp[n])
```

## Exercise

Read `n` (`n >= 1`) and print the number of distinct ways to climb `n` stairs taking 1 or 2 steps at a time.

```python starter
n = int(input())
print(0)
```

```python solution
n = int(input())
a, b = 1, 1
for _ in range(2, n + 1):
    a, b = b, a + b
print(b)
```

```input
5
```

```tests
{"name": "five", "stdin": "5", "expected": "8"}
{"name": "one", "stdin": "1", "expected": "1"}
```
