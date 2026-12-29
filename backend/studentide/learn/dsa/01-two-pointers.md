---
title: Two Pointers & Pair Sum
summary: Find a target pair in a sorted list in O(n) time without nested loops.
---
When a list is already sorted, two pointers (`left` at the start, `right` at the end) can find a pair summing to `target` in one pass:

- If `nums[left] + nums[right] < target`, move `left += 1` to increase the sum.
- If `nums[left] + nums[right] > target`, move `right -= 1` to decrease the sum.

```python
nums = [1, 3, 4, 7, 10]
target = 11
left, right = 0, len(nums) - 1
while left < right:
    s = nums[left] + nums[right]
    if s == target:
        print(left, right)
        break
    elif s < target:
        left += 1
    else:
        right -= 1
```

## Exercise

Read space-separated sorted integers on line 1 and `target` on line 2. Print the two 0-based indices separated by a space, or `-1` if no pair exists.

```python starter
nums = list(map(int, input().split()))
target = int(input())
# Use left and right pointers
print(-1)
```

```python solution
nums = list(map(int, input().split()))
target = int(input())
left, right = 0, len(nums) - 1
found = False
while left < right:
    s = nums[left] + nums[right]
    if s == target:
        print(left, right)
        found = True
        break
    elif s < target:
        left += 1
    else:
        right -= 1
if not found:
    print(-1)
```

```input
2 5 7 11 15
9
```

```tests
{"name": "found", "stdin": "2 5 7 11 15\n9", "expected": "0 2"}
{"name": "missing", "stdin": "1 2 3 4\n10", "expected": "-1"}
```
