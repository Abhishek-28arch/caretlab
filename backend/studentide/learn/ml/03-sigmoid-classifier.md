---
title: Sigmoid & Binary Classification
summary: Map raw logits to probabilities between 0 and 1 using the logistic sigmoid.
---
The sigmoid function `1 / (1 + math.exp(-z))` turns any real score `z` into a probability. A threshold of `0.5` maps it to class `1` or `0`.

```python
import math

def sigmoid(z):
    return 1.0 / (1.0 + math.exp(-z))

p = sigmoid(1.5)
print(f"{p:.4f}", 1 if p >= 0.5 else 0)
```

## Exercise

Read a float `z` and print `prob class` where `prob` is rounded to 4 decimal places (`:.4f`) and `class` is `1` if `prob >= 0.5` else `0`.

```python starter
import math
z = float(input())
print("0.5000 1")
```

```python solution
import math
z = float(input())
p = 1.0 / (1.0 + math.exp(-z))
print(f"{p:.4f} {1 if p >= 0.5 else 0}")
```

```input
0.0
```

```tests
{"name": "zero", "stdin": "0.0", "expected": "0.5000 1"}
{"name": "neg", "stdin": "-2.0", "expected": "0.1192 0"}
```
