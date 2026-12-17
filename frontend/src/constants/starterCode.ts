export const STARTER_CODE: Record<string, string> = {
  python: `# TraceLab - Python Demo
# Edit this code and click Run to trace its execution

def greet(name):
    message = f"Hello, {name}!"
    return message

x = 10
y = 20
total = x + y

result = greet("TraceLab")
print(result)
print(f"Sum of {x} + {y} = {total}")

numbers = [1, 2, 3, 4, 5]
squared = [n ** 2 for n in numbers]
print(f"Squares: {squared}")
`,
  c: `#include <stdio.h>

// TraceLab - C Demo
// Edit this code and click Run to trace its execution

int add(int a, int b) {
    int result = a + b;
    return result;
}

int main() {
    int x = 10;
    int y = 20;
    int total = add(x, y);
    
    printf("Hello from TraceLab!\\n");
    printf("Sum of %d + %d = %d\\n", x, y, total);
    
    // Loop example
    int arr[] = {1, 2, 3, 4, 5};
    int n = 5;
    int sum = 0;
    for (int i = 0; i < n; i++) {
        sum += arr[i];
    }
    printf("Array sum: %d\\n", sum);
    
    return 0;
}
`,
};

