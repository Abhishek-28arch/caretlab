---
title: Binary Search
summary: Halve the search space each step for O(log n) lookup.
---
Binary search maintains `lo` and `hi` bounds and checks `mid = (lo + hi) // 2`.

```python
arr = [1, 3, 5, 7, 9]
target = 7
lo, hi = 0, len(arr) - 1
ans = -1
while lo <= hi:
    mid = (lo + hi) // 2
    if arr[mid] == target:
        ans = mid
        break
    elif arr[mid] < target:
        lo = mid + 1
    else:
        hi = mid - 1
print(ans)
```

## Exercise

Read sorted integers on line 1 and `target` on line 2. Print the index of `target`, or `-1` if not found.

```python starter
arr = list(map(int, input().split()))
target = int(input())
print(-1)
```

```python solution
arr = list(map(int, input().split()))
target = int(input())
lo, hi = 0, len(arr) - 1
ans = -1
while lo <= hi:
    mid = (lo + hi) // 2
    if arr[mid] == target:
        ans = mid
        break
    elif arr[mid] < target:
        lo = mid + 1
    else:
        hi = mid - 1
print(ans)
```

```input
1 3 5 7 9
7
```

```tests
{"name": "present", "stdin": "1 3 5 7 9\n7", "expected": "3"}
{"name": "absent", "stdin": "1 3 5 7 9\n4", "expected": "-1"}
```
