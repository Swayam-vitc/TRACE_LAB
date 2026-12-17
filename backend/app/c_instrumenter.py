"""
C Code Instrumenter for TraceLab.
Injects tracing hooks to capture:
- Line execution events
- Variable values (int, float, double, char, string, pointers, arrays)
- Function call frames and call stack
"""
import re

C_HEADER = r"""
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static FILE* __trace_file = NULL;
static int __trace_step = 0;
#define __TRACE_MAX_STEPS 600

typedef struct {
    char fn[64];
    int line;
} __TraceFrame;

static __TraceFrame __trace_stack[64];
static int __trace_stack_depth = 0;

static void __trace_init(void) {
    setvbuf(stdout, NULL, _IONBF, 0);
    const char* fd_str = getenv("TRACE_OUTPUT_FD");
    if (fd_str && fd_str[0] != '\0') {
        int fd = atoi(fd_str);
        if (fd > 2) {
            __trace_file = fdopen(fd, "w");
            if (__trace_file) return;
        }
    }
    const char* p = getenv("TRACE_OUTPUT_FILE");
    if (p) {
        __trace_file = fopen(p, "w");
    }
}

static void __trace_input_req(int line, const char* fn) {
    fflush(stdout);
    if (!__trace_file) return;
    fprintf(__trace_file, "{\"event\":\"input_requested\",\"line\":%d,\"fn\":\"%s\"}\n",
            line, fn ? fn : "<main>");
    fflush(__trace_file);
}

static void __trace_var_uninit(const char* name, const char* type_name, int is_first) {
    if (!__trace_file || __trace_step > __TRACE_MAX_STEPS) return;
    fprintf(__trace_file,
            "%s\"%s\":{\"name\":\"%s\",\"type_name\":\"%s\",\"value\":\"not assigned\",\"is_array\":false,\"state\":\"uninitialized\"}",
            is_first ? "" : ",", name, name, type_name);
}

static void __trace_push_frame(const char* fn, int line) {
    if (__trace_stack_depth < 64) {
        strncpy(__trace_stack[__trace_stack_depth].fn, fn, 63);
        __trace_stack[__trace_stack_depth].fn[63] = '\0';
        __trace_stack[__trace_stack_depth].line = line;
        __trace_stack_depth++;
    }
}

static void __trace_pop_frame(void) {
    if (__trace_stack_depth > 0) {
        __trace_stack_depth--;
    }
}

static void __trace_update_frame_line(int line) {
    if (__trace_stack_depth > 0) {
        __trace_stack[__trace_stack_depth - 1].line = line;
    }
}

static void __trace_step_start(int line, const char* fn) {
    if (!__trace_file || __trace_step >= __TRACE_MAX_STEPS) return;
    __trace_step++;
    __trace_update_frame_line(line);
    fprintf(__trace_file, "{\"step\":%d,\"line\":%d,\"event\":\"line\",\"fn\":\"%s\",\"call_stack\":[",
            __trace_step, line, fn ? fn : "<main>");
    for (int i = 0; i < __trace_stack_depth; i++) {
        fprintf(__trace_file, "{\"function_name\":\"%s\",\"line\":%d,\"filename\":\"<source>\"}%s",
                __trace_stack[i].fn, __trace_stack[i].line, (i < __trace_stack_depth - 1) ? "," : "");
    }
    fprintf(__trace_file, "],\"variables\":{");
}

static void __trace_var_int(const char* name, long long val, int is_first) {
    if (!__trace_file || __trace_step > __TRACE_MAX_STEPS) return;
    fprintf(__trace_file, "%s\"%s\":{\"name\":\"%s\",\"type_name\":\"int\",\"value\":\"%lld\",\"is_array\":false}",
            is_first ? "" : ",", name, name, val);
}

static void __trace_var_double(const char* name, double val, int is_first) {
    if (!__trace_file || __trace_step > __TRACE_MAX_STEPS) return;
    fprintf(__trace_file, "%s\"%s\":{\"name\":\"%s\",\"type_name\":\"double\",\"value\":\"%.4g\",\"is_array\":false}",
            is_first ? "" : ",", name, name, val);
}

static void __trace_var_char(const char* name, char val, int is_first) {
    if (!__trace_file || __trace_step > __TRACE_MAX_STEPS) return;
    char escaped[8];
    if (val == '\n') strcpy(escaped, "\\n");
    else if (val == '\t') strcpy(escaped, "\\t");
    else if (val == '\r') strcpy(escaped, "\\r");
    else if (val == '\\') strcpy(escaped, "\\\\");
    else if (val == '\'') strcpy(escaped, "\\'");
    else if (val >= 32 && val <= 126) sprintf(escaped, "%c", val);
    else sprintf(escaped, "\\x%02x", (unsigned char)val);
    fprintf(__trace_file, "%s\"%s\":{\"name\":\"%s\",\"type_name\":\"char\",\"value\":\"'%s'\",\"is_array\":false}",
            is_first ? "" : ",", name, name, escaped);
}

static void __trace_var_str(const char* name, const char* val, int is_first) {
    if (!__trace_file || __trace_step > __TRACE_MAX_STEPS) return;
    if (!val) {
        fprintf(__trace_file, "%s\"%s\":{\"name\":\"%s\",\"type_name\":\"char*\",\"value\":\"NULL\",\"is_array\":false}",
                is_first ? "" : ",", name, name);
    } else {
        fprintf(__trace_file, "%s\"%s\":{\"name\":\"%s\",\"type_name\":\"string\",\"value\":\"\\\"",
                is_first ? "" : ",", name, name);
        for (int i = 0; val[i] && i < 50; i++) {
            if (val[i] == '"' || val[i] == '\\') fputc('\\', __trace_file);
            fputc(val[i], __trace_file);
        }
        fprintf(__trace_file, "\\\"\",\"is_array\":false}");
    }
}

static void __trace_var_ptr(const char* name, const void* val, int is_first) {
    if (!__trace_file || __trace_step > __TRACE_MAX_STEPS) return;
    fprintf(__trace_file, "%s\"%s\":{\"name\":\"%s\",\"type_name\":\"pointer\",\"value\":\"%p\",\"is_array\":false}",
            is_first ? "" : ",", name, name, val);
}

static void __trace_var_int_arr(const char* name, const int* arr, int size, int is_first) {
    if (!__trace_file || __trace_step > __TRACE_MAX_STEPS) return;
    int limit = size < 30 ? size : 30;
    fprintf(__trace_file, "%s\"%s\":{\"name\":\"%s\",\"type_name\":\"int[]\",\"value\":\"[",
            is_first ? "" : ",", name, name);
    for (int i = 0; i < limit; i++) {
        fprintf(__trace_file, "%d%s", arr[i], (i < limit - 1) ? ", " : "");
    }
    if (size > limit) fprintf(__trace_file, ", ...+%d", size - limit);
    fprintf(__trace_file, "]\",\"is_array\":true,\"elements\":[");
    for (int i = 0; i < limit; i++) {
        fprintf(__trace_file, "\"%d\"%s", arr[i], (i < limit - 1) ? "," : "");
    }
    fprintf(__trace_file, "]}");
}

static void __trace_var_double_arr(const char* name, const double* arr, int size, int is_first) {
    if (!__trace_file || __trace_step > __TRACE_MAX_STEPS) return;
    int limit = size < 30 ? size : 30;
    fprintf(__trace_file, "%s\"%s\":{\"name\":\"%s\",\"type_name\":\"double[]\",\"value\":\"[",
            is_first ? "" : ",", name, name);
    for (int i = 0; i < limit; i++) {
        fprintf(__trace_file, "%.4g%s", arr[i], (i < limit - 1) ? ", " : "");
    }
    if (size > limit) fprintf(__trace_file, ", ...+%d", size - limit);
    fprintf(__trace_file, "]\",\"is_array\":true,\"elements\":[");
    for (int i = 0; i < limit; i++) {
        fprintf(__trace_file, "\"%.4g\"%s", arr[i], (i < limit - 1) ? "," : "");
    }
    fprintf(__trace_file, "]}");
}

static void __trace_step_end(void) {
    if (!__trace_file || __trace_step > __TRACE_MAX_STEPS) return;
    fprintf(__trace_file, "}}\n");
    fflush(__trace_file);
    if (__trace_step >= __TRACE_MAX_STEPS) {
        fclose(__trace_file);
        __trace_file = NULL;
    }
}
"""

TYPES_PATTERN = r'\b(int|long|short|unsigned|float|double|char|size_t|bool)\b'

def parse_variable_decls(line: str) -> list[dict]:
    """Extract declared variables from a declaration statement."""
    # Match type prefix
    m = re.match(r'^\s*(?:const\s+)?(int|long|short|unsigned(?:\s+int)?|float|double|char|size_t|bool)\s+([^;]+);', line)
    if not m:
        return []
    
    type_name = m.group(1).strip()
    rest = m.group(2)
    
    # Split by comma (outside brackets and parens)
    vars_found = []
    # Tokenize declarations: e.g. "x = 10, y = 20, arr[] = {1, 2}"
    parts = []
    cur = []
    b_level = 0
    p_level = 0
    for ch in rest:
        if ch in '{[':
            b_level += 1
        elif ch in '}]':
            b_level -= 1
        elif ch == '(':
            p_level += 1
        elif ch == ')':
            p_level -= 1
        elif ch == ',' and b_level == 0 and p_level == 0:
            parts.append("".join(cur).strip())
            cur = []
            continue
        cur.append(ch)
    if cur:
        parts.append("".join(cur).strip())
        
    for part in parts:
        part = part.strip()
        if not part:
            continue

        has_init = '=' in part
        
        # Check if pointer: *p or * p
        is_ptr = False
        if part.startswith('*'):
            is_ptr = True
            part = part[1:].strip()
            
        # Check if array: arr[10] or arr[]
        arr_match = re.match(r'^([a-zA-Z_]\w*)\s*\[([^\]]*)\]', part)
        if arr_match:
            name = arr_match.group(1)
            vars_found.append({
                "name": name,
                "type": type_name,
                "is_array": True,
                "is_ptr": False,
                "initialized": has_init,
            })
            continue
            
        # Normal variable: name or name = val
        var_match = re.match(r'^([a-zA-Z_]\w*)', part)
        if var_match:
            name = var_match.group(1)
            vars_found.append({
                "name": name,
                "type": type_name if not is_ptr else "pointer",
                "is_array": False,
                "is_ptr": is_ptr,
                "initialized": has_init,
            })
            
    return vars_found


def parse_function_signature(line: str):
    """Detect if line is a function definition like 'int add(int a, int b) {'"""
    m = re.match(
        r'^\s*(?:static\s+)?(void|int|long|short|unsigned|float|double|char|size_t|bool)\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)\s*\{?',
        line
    )
    if not m:
        return None
    ret_type = m.group(1)
    fn_name = m.group(2)
    params_str = m.group(3).strip()
    
    # Exclude control structures like if (...) or while (...)
    if fn_name in ('if', 'while', 'for', 'switch', 'return', 'sizeof'):
        return None
        
    params = []
    if params_str and params_str != 'void':
        for p in params_str.split(','):
            p = p.strip()
            pm = re.search(r'(int|long|short|unsigned|float|double|char|size_t|bool)\s+(?:\*\s*)?([a-zA-Z_]\w*)', p)
            if pm:
                ptype = pm.group(1)
                pname = pm.group(2)
                is_ptr = '*' in p
                params.append({
                    "name": pname,
                    "type": ptype if not is_ptr else "pointer",
                    "is_array": False,
                    "is_ptr": is_ptr,
                    "initialized": True,
                })
                
    return {
        "return_type": ret_type,
        "name": fn_name,
        "params": params
    }


def make_var_trace_code(variables: list[dict]) -> str:
    """Generate C calls to trace all current in-scope variables."""
    if not variables:
        return ""
    calls = []
    for idx, v in enumerate(variables):
        name = v["name"]
        vtype = v["type"]
        is_first = 1 if idx == 0 else 0
        if not v.get("initialized", True):
            display_type = f"{vtype}[]" if v.get("is_array") else vtype
            calls.append(f'__trace_var_uninit("{name}", "{display_type}", {is_first});')
        elif v["is_array"]:
            if vtype in ('float', 'double'):
                calls.append(f'__trace_var_double_arr("{name}", {name}, sizeof({name})/sizeof({name}[0]), {is_first});')
            else:
                calls.append(f'__trace_var_int_arr("{name}", {name}, sizeof({name})/sizeof({name}[0]), {is_first});')
        elif v["is_ptr"]:
            calls.append(f'__trace_var_ptr("{name}", (void*){name}, {is_first});')
        elif vtype in ('float', 'double'):
            calls.append(f'__trace_var_double("{name}", (double){name}, {is_first});')
        elif vtype == 'char':
            calls.append(f'__trace_var_char("{name}", {name}, {is_first});')
        else:
            calls.append(f'__trace_var_int("{name}", (long long){name}, {is_first});')
    return " ".join(calls)


_INPUT_CALL_RE = re.compile(r'\b(scanf\s*\(|fscanf\s*\(\s*stdin\b|fgets\s*\([^;]*\bstdin\b|getchar\s*\()')


def _mark_assigned_vars(stmt: str, active_vars: list[dict]) -> bool:
    """Mark any uninitialized variables assigned or passed by address/buffer in stmt."""
    changed = False
    for v in active_vars:
        if v.get("initialized", True):
            continue
        name = v["name"]
        # Direct assignment: name = ..., name += ..., name++, ++name
        if re.search(rf'\b{re.escape(name)}\s*(?:[+\-*/%&|^]?=(?!=)|\+\+|--)', stmt):
            v["initialized"] = True
            changed = True
            continue
        if re.search(rf'(?:\+\+|--)\s*{re.escape(name)}\b', stmt):
            v["initialized"] = True
            changed = True
            continue
        # Address-of in scanf(&a) or array buffer in scanf("%s", buf) / fgets(buf, ...)
        if re.search(rf'&\s*{re.escape(name)}\b', stmt):
            v["initialized"] = True
            changed = True
            continue
        if (v.get("is_array") or v.get("is_ptr")) and re.search(rf'\b(?:scanf|fscanf|fgets)\s*\([^;]*\b{re.escape(name)}\b', stmt):
            v["initialized"] = True
            changed = True
    return changed


def instrument_c_code_with_vars(source: str) -> str:
    """
    Instruments C code to emit step events with variables and call stack.
    """
    lines = source.split("\n")
    out = []
    
    # We maintain active scopes: each scope is a dict with 'fn' and 'vars': list[dict]
    # scopes stack: [ { 'fn': 'main', 'vars': [...] }, ... ]
    current_fn = None
    fn_stack = []
    brace_depth = 0
    scope_vars_by_depth = {}  # depth -> list of var dicts
    
    in_block_comment = False
    
    for lineno, line in enumerate(lines, start=1):
        stripped = line.strip()
        indent = " " * (len(line) - len(line.lstrip()))
        
        # Handle comments
        if "/*" in stripped and not in_block_comment:
            if "*/" not in stripped[stripped.index("/*") + 2:]:
                in_block_comment = True
        if in_block_comment:
            out.append(line)
            if "*/" in stripped:
                in_block_comment = False
            continue
            
        if stripped.startswith("//") or stripped.startswith("#") or not stripped:
            out.append(line)
            continue
            
        # Check function definition
        fn_info = parse_function_signature(stripped)
        if fn_info and brace_depth == 0:
            current_fn = fn_info["name"]
            out.append(line)
            # If function has opening brace on same line
            if "{" in stripped:
                brace_depth += 1
                scope_vars_by_depth[brace_depth] = list(fn_info["params"])
                out.append(f"{indent}    __trace_push_frame(\"{current_fn}\", {lineno});")
                if current_fn == "main":
                    out.append(f"{indent}    __trace_init();")
            continue
            
        # If opening brace was on next line
        if stripped == "{" and current_fn and brace_depth == 0:
            brace_depth += 1
            out.append(line)
            scope_vars_by_depth[brace_depth] = []
            out.append(f"{indent}    __trace_push_frame(\"{current_fn}\", {lineno});")
            if current_fn == "main":
                out.append(f"{indent}    __trace_init();")
            continue
            
        # Tracking brace depth
        open_b = stripped.count("{")
        close_b = stripped.count("}")
        
        # Collect all active variables across all depths up to current
        def get_all_active_vars():
            res = []
            seen = set()
            for d in range(1, brace_depth + 1):
                for v in scope_vars_by_depth.get(d, []):
                    if v["name"] not in seen:
                        seen.add(v["name"])
                        res.append(v)
            return res
            
        # If line contains variable declarations: e.g. "int x = 10;"
        new_vars = parse_variable_decls(stripped)
        
        # Check if line is a for-loop with declaration: for (int i = 0; ...)
        for_decl_match = re.search(r'for\s*\(\s*(int|long|short|unsigned)\s+([a-zA-Z_]\w*)\s*=\s*([^;]+);', stripped)
        loop_var = None
        if for_decl_match:
            loop_var = {
                "name": for_decl_match.group(2),
                "type": for_decl_match.group(1),
                "is_array": False,
                "is_ptr": False
            }
            
        # If inside a function
        if current_fn and brace_depth > 0:
            # Check for return statement
            if stripped.startswith("return ") or stripped == "return;":
                all_v = get_all_active_vars()
                var_code = make_var_trace_code(all_v)
                out.append(f"{indent}__trace_step_start({lineno}, \"{current_fn}\"); {var_code} __trace_step_end();")
                out.append(f"{indent}__trace_pop_frame();")
                out.append(line)
                brace_depth += open_b - close_b
                continue
                
            # If line is declaration
            if new_vars:
                out.append(line)
                # Register new vars in current depth
                if brace_depth not in scope_vars_by_depth:
                    scope_vars_by_depth[brace_depth] = []
                scope_vars_by_depth[brace_depth].extend(new_vars)
                
                # Trace AFTER declaration so variable is initialized
                all_v = get_all_active_vars()
                var_code = make_var_trace_code(all_v)
                out.append(f"{indent}__trace_step_start({lineno}, \"{current_fn}\"); {var_code} __trace_step_end();")
                
                brace_depth += open_b - close_b
                continue
                
            # If line is a for loop
            if loop_var:
                out.append(line)
                if "{" in stripped:
                    brace_depth += 1
                    if brace_depth not in scope_vars_by_depth:
                        scope_vars_by_depth[brace_depth] = []
                    scope_vars_by_depth[brace_depth].append(loop_var)
                continue
                
            # Normal statement inside function (e.g. printf, assignments, scanf, loop bodies)
            if not stripped.endswith("{") and stripped != "}" and stripped != "{":
                all_v = get_all_active_vars()
                var_code = make_var_trace_code(all_v)
                out.append(f"{indent}__trace_step_start({lineno}, \"{current_fn}\"); {var_code} __trace_step_end();")
                is_input_stmt = bool(_INPUT_CALL_RE.search(stripped))
                if is_input_stmt:
                    out.append(f"{indent}__trace_input_req({lineno}, \"{current_fn}\");")
                out.append(line)
                assigned_now = _mark_assigned_vars(stripped, all_v)
                if is_input_stmt or assigned_now:
                    post_var_code = make_var_trace_code(all_v)
                    out.append(f"{indent}__trace_step_start({lineno}, \"{current_fn}\"); {post_var_code} __trace_step_end();")
                prev_depth = brace_depth
                brace_depth += open_b - close_b
                if brace_depth < prev_depth:
                    for d in list(scope_vars_by_depth.keys()):
                        if d > brace_depth:
                            scope_vars_by_depth.pop(d, None)
                if current_fn and brace_depth <= 0:
                    current_fn = None
                    brace_depth = 0
                    scope_vars_by_depth.clear()
                continue
                
        out.append(line)
        
        # Update brace depth
        prev_depth = brace_depth
        brace_depth += open_b - close_b
        
        # Clean up scopes that closed
        if brace_depth < prev_depth:
            for d in list(scope_vars_by_depth.keys()):
                if d > brace_depth:
                    scope_vars_by_depth.pop(d, None)
                    
        # Check if function ended
        if current_fn and brace_depth <= 0:
            current_fn = None
            brace_depth = 0
            scope_vars_by_depth.clear()
            
    return C_HEADER + "\n" + "\n".join(out)
