---
title: Sliding Window Maximum Sum
summary: Compute the maximum sum of any contiguous subarray of size k in O(n).
---
Instead of re-summing `k` elements at every index, slide the window by adding the incoming element and subtracting the outgoing element.

```python
nums = [2, 1, 5, 1, 3, 2]
k = 3
win = sum(nums[:k])
best = win
for i in range(k, len(nums)):
    win += nums[i] - nums[i - k]
    best = max(best, win)
print(best)
```

## Exercise

Read integers on line 1 and `k` on line 2. Print the maximum sum of any subarray of length `k`.

```python starter
nums = list(map(int, input().split()))
k = int(input())
print(0)
```

```python solution
nums = list(map(int, input().split()))
k = int(input())
win = sum(nums[:k])
best = win
for i in range(k, len(nums)):
    win += nums[i] - nums[i - k]
    if win > best:
        best = win
print(best)
```

```input
2 1 5 1 3 2
3
```

```tests
{"name": "sample", "stdin": "2 1 5 1 3 2\n3", "expected": "9"}
```
