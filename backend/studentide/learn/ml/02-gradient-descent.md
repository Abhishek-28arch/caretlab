---
title: Gradient Descent Update
summary: Update weight w and bias b in the opposite direction of the loss gradient.
---
For MSE loss `L = (1/n) * sum((w*x + b - y)^2)`:
- `dw = (2 / n) * sum((w * x + b - y) * x)`
- `db = (2 / n) * sum(w * x + b - y)`
- Update: `w -= lr * dw`, `b -= lr * db`.

```python
xs, ys = [1.0, 2.0], [2.0, 4.0]
w, b, lr = 0.0, 0.0, 0.1
n = len(xs)
dw = (2 / n) * sum((w * x + b - y) * x for x, y in zip(xs, ys))
db = (2 / n) * sum((w * x + b - y) for x, y in zip(xs, ys))
print(round(w - lr * dw, 3), round(b - lr * db, 3))
```

## Exercise

Read `w b lr` on line 1, `xs` on line 2, `ys` on line 3. Perform **one** gradient descent step and print the updated `w` and `b` formatted to 2 decimal places.

```python starter
w, b, lr = map(float, input().split())
xs = list(map(float, input().split()))
ys = list(map(float, input().split()))
print(f"{w:.2f} {b:.2f}")
```

```python solution
w, b, lr = map(float, input().split())
xs = list(map(float, input().split()))
ys = list(map(float, input().split()))
n = len(xs)
dw = (2 / n) * sum((w * x + b - y) * x for x, y in zip(xs, ys))
db = (2 / n) * sum((w * x + b - y) for x, y in zip(xs, ys))
print(f"{w - lr * dw:.2f} {b - lr * db:.2f}")
```

```input
0 0 0.1
1 2
2 4
```

```tests
{"name": "one-step", "stdin": "0 0 0.1\n1 2\n2 4", "expected": "1.00 0.60"}
```
