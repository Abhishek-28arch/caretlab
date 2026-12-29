---
title: Linear Predictions & Mean Squared Error
summary: Measure how far a linear model's predictions are from true targets using MSE.
---
A 1D linear model predicts `y_hat = w * x + b`. **Mean Squared Error (MSE)** averages `(y_hat - y) ** 2` across all examples.

```python
xs = [1.0, 2.0, 3.0]
ys = [3.0, 5.0, 7.0]
w, b = 2.0, 1.0
mse = sum((w * x + b - y) ** 2 for x, y in zip(xs, ys)) / len(xs)
print(f"{mse:.2f}")
```

## Exercise

Read `w` and `b` on line 1, `xs` on line 2, and `ys` on line 3. Print the MSE rounded to 2 decimal places (`:.2f`).

```python starter
w, b = map(float, input().split())
xs = list(map(float, input().split()))
ys = list(map(float, input().split()))
print("0.00")
```

```python solution
w, b = map(float, input().split())
xs = list(map(float, input().split()))
ys = list(map(float, input().split()))
mse = sum((w * x + b - y) ** 2 for x, y in zip(xs, ys)) / len(xs)
print(f"{mse:.2f}")
```

```input
2 0
1 2 3
3 5 7
```

```tests
{"name": "mse", "stdin": "2 0\n1 2 3\n3 5 7", "expected": "1.00"}
```
