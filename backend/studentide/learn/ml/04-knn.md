---
title: K-Nearest Neighbors (1D KNN)
summary: Classify a query point by majority vote of its k closest training examples.
---
KNN stores training `(x, label)` pairs and predicts the most common label among the `k` points with smallest `abs(x - query)`.

```python
pts = [(1.0, 0), (2.0, 0), (8.0, 1), (9.0, 1)]
q = 7.5
k = 3
nearest = sorted(pts, key=lambda p: abs(p[0] - q))[:k]
votes = sum(label for _, label in nearest)
print(1 if votes > k / 2 else 0)
```

## Exercise

Read `k` and `q` on line 1, `xs` on line 2, and binary labels (`0` or `1`) on line 3. Print the predicted class (`0` or `1`).

```python starter
k_str, q_str = input().split()
k, q = int(k_str), float(q_str)
xs = list(map(float, input().split()))
ys = list(map(int, input().split()))
print(0)
```

```python solution
k_str, q_str = input().split()
k, q = int(k_str), float(q_str)
xs = list(map(float, input().split()))
ys = list(map(int, input().split()))
nearest = sorted(zip(xs, ys), key=lambda p: abs(p[0] - q))[:k]
ones = sum(label for _, label in nearest)
print(1 if ones > k / 2 else 0)
```

```input
3 7.5
1 2 8 9
0 0 1 1
```

```tests
{"name": "knn", "stdin": "3 7.5\n1 2 8 9\n0 0 1 1", "expected": "1"}
```
