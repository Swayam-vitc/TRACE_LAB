import type { Language } from '../../types/trace';

export interface CodeTemplate {
  id: string;
  label: string;
  description: string;
  code: string;
  defaultInput?: string;
}

export const VISUALIZER_TEMPLATES: Record<Language, CodeTemplate[]> = {
  c: [
    {
      id: 'c-loop',
      label: 'Loop & Sum',
      description: 'Accumulate a sum across iterations',
      code: `#include <stdio.h>

int main() {
    int n = 5;
    int sum = 0;

    for (int i = 1; i <= n; i++) {
        sum += i;
    }

    printf("Sum 1..%d = %d\\n", n, sum);
    return 0;
}
`,
    },
    {
      id: 'c-input',
      label: 'Program Input (scanf)',
      description: 'Read two integers from stdin and compute average',
      defaultInput: '14\n26',
      code: `#include <stdio.h>

int main() {
    int a = 0, b = 0;
    if (scanf("%d %d", &a, &b) != 2) {
        printf("Expected two integers on input.\\n");
        return 1;
    }

    int sum = a + b;
    double avg = sum / 2.0;
    printf("a = %d, b = %d\\n", a, b);
    printf("sum = %d, avg = %.1f\\n", sum, avg);
    return 0;
}
`,
    },
    {
      id: 'c-function',
      label: 'Functions & Call Stack',
      description: 'Observe function calls, parameters, and return values',
      code: `#include <stdio.h>

int square(int x) {
    int sq = x * x;
    return sq;
}

int sum_of_squares(int a, int b) {
    int left = square(a);
    int right = square(b);
    return left + right;
}

int main() {
    int result = sum_of_squares(3, 4);
    printf("3^2 + 4^2 = %d\\n", result);
    return 0;
}
`,
    },
    {
      id: 'c-array',
      label: 'Array Traversal',
      description: 'Find the maximum element in an integer array',
      code: `#include <stdio.h>

int main() {
    int scores[] = {12, 45, 19, 64, 31};
    int n = 5;
    int max_val = scores[0];

    for (int i = 1; i < n; i++) {
        if (scores[i] > max_val) {
            max_val = scores[i];
        }
    }

    printf("Max score = %d\\n", max_val);
    return 0;
}
`,
    },
    {
      id: 'c-bsearch',
      label: 'Binary Search',
      description: 'Search a sorted array in O(log n) steps',
      code: `#include <stdio.h>

int binary_search(int arr[], int n, int target) {
    int left = 0, right = n - 1;
    while (left <= right) {
        int mid = left + (right - left) / 2;
        if (arr[mid] == target) return mid;
        if (arr[mid] < target) left = mid + 1;
        else right = mid - 1;
    }
    return -1;
}

int main() {
    int arr[] = {2, 5, 8, 12, 16, 23, 38};
    int idx = binary_search(arr, 7, 16);
    printf("Found 16 at index %d\\n", idx);
    return 0;
}
`,
    },
  ],
  python: [
    {
      id: 'py-loop',
      label: 'Loop & Sum',
      description: 'Accumulate a running total in a for loop',
      code: `n = 5
total = 0

for i in range(1, n + 1):
    total += i

print(f"Sum 1..{n} = {total}")
`,
    },
    {
      id: 'py-input',
      label: 'Program Input (input)',
      description: 'Read user values line-by-line from Program Input',
      defaultInput: 'Ada\n3',
      code: `name = input("Enter your name: ")
count = int(input("Repeat count: "))

for i in range(1, count + 1):
    print(f"{i}. Hello, {name}!")
`,
    },
    {
      id: 'py-function',
      label: 'Functions & Call Stack',
      description: 'Trace nested function calls and return values',
      code: `def factorial(n):
    if n <= 1:
        return 1
    prev = factorial(n - 1)
    return n * prev

num = 4
ans = factorial(num)
print(f"{num}! = {ans}")
`,
    },
    {
      id: 'py-array',
      label: 'List Operations',
      description: 'Watch list elements update step by step',
      code: `nums = [4, 9, 2, 7, 5]
doubled = []

for val in nums:
    doubled.append(val * 2)

print("Original:", nums)
print("Doubled:", doubled)
`,
    },
    {
      id: 'py-bsearch',
      label: 'Binary Search',
      description: 'Search a sorted list in O(log n) steps',
      code: `def binary_search(arr, target):
    left, right = 0, len(arr) - 1
    while left <= right:
        mid = (left + right) // 2
        if arr[mid] == target:
            return mid
        if arr[mid] < target:
            left = mid + 1
        else:
            right = mid - 1
    return -1

nums = [2, 5, 8, 12, 16, 23, 38]
idx = binary_search(nums, 16)
print(f"Found 16 at index {idx}")
`,
    },
  ],
};
