---
title: Evaluation Metrics (Accuracy & Precision)
summary: Score a classifier on test predictions instead of guessing blindly.
---
- **Accuracy** = correct predictions / total predictions.
- **Precision** = true positives / (true positives + false positives).

```python
y_true = [1, 0, 1, 1, 0]
y_pred = [1, 0, 0, 1, 1]
acc = sum(t == p for t, p in zip(y_true, y_pred)) / len(y_true)
print(f"{acc:.2f}")
```

## Exercise

Read `y_true` on line 1 and `y_pred` on line 2. Print `accuracy precision` formatted to 2 decimal places.

```python starter
y_true = list(map(int, input().split()))
y_pred = list(map(int, input().split()))
print("0.00 0.00")
```

```python solution
y_true = list(map(int, input().split()))
y_pred = list(map(int, input().split()))
acc = sum(t == p for t, p in zip(y_true, y_pred)) / len(y_true)
tp = sum(t == 1 and p == 1 for t, p in zip(y_true, y_pred))
fp = sum(t == 0 and p == 1 for t, p in zip(y_true, y_pred))
prec = tp / (tp + fp) if (tp + fp) > 0 else 0.0
print(f"{acc:.2f} {prec:.2f}")
```

```input
1 0 1 1 0
1 0 0 1 1
```

```tests
{"name": "metrics", "stdin": "1 0 1 1 0\n1 0 0 1 1", "expected": "0.60 0.67"}
```
