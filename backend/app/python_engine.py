"""
Python execution engine using sys.settrace for real execution tracing.
Executes user code in a subprocess for isolation.
"""
import sys
import os
import subprocess
import json
import tempfile
import textwrap
from pathlib import Path
from .models import (
    ExecutionResult, TraceStep, VariableInfo, CallFrame,
    Language, EventType
)

TRACER_SCRIPT = r'''
import sys
import json
import io
import traceback
import builtins
import os

MAX_STEPS = 500
MAX_OUTPUT = 50000

steps = []
step_counter = [0]
call_stack = []
current_output = io.StringIO()
current_vars = {}
output_buffer = [""]

SKIP_VARS = frozenset({
    "__name__", "__doc__", "__package__", "__loader__",
    "__spec__", "__builtins__", "__file__", "__cached__",
    "__annotations__", "__build_class__",
})

def safe_repr(value, depth=0):
    if depth > 3:
        return "..."
    t = type(value)
    type_name = t.__name__
    try:
        if value is None:
            return "None"
        if isinstance(value, bool):
            return str(value)
        if isinstance(value, (int, float)):
            return repr(value)
        if isinstance(value, str):
            s = repr(value)
            return s[:200] + "..." if len(s) > 200 else s
        if isinstance(value, (list, tuple)):
            items = [safe_repr(v, depth+1) for v in value[:20]]
            if isinstance(value, list):
                r = "[" + ", ".join(items) + "]"
            else:
                r = "(" + ", ".join(items) + ")"
            if len(value) > 20:
                r = r[:-1] + f", ...+{len(value)-20}]"
            return r
        if isinstance(value, dict):
            items = []
            for k, v in list(value.items())[:10]:
                items.append(f"{safe_repr(k, depth+1)}: {safe_repr(v, depth+1)}")
            r = "{" + ", ".join(items) + "}"
            if len(value) > 10:
                r += f" +{len(value)-10} more"
            return r
        if isinstance(value, set):
            items = [safe_repr(v, depth+1) for v in list(value)[:10]]
            r = "{" + ", ".join(items) + "}"
            return r
        return repr(value)[:200]
    except Exception:
        try:
            return f"<{type_name}>"
        except Exception:
            return "<object>"

def make_var_info(name, value):
    t = type(value)
    type_name = t.__name__
    is_array = isinstance(value, (list, tuple))
    elements = None
    if is_array:
        elements = [safe_repr(v, 1) for v in list(value)[:50]]
    return {
        "name": name,
        "type_name": type_name,
        "value": safe_repr(value),
        "is_array": is_array,
        "elements": elements,
    }

def filter_vars(frame_locals):
    result = {}
    for k, v in frame_locals.items():
        if k.startswith("_") and k != "__main__":
            continue
        if k in SKIP_VARS:
            continue
        if callable(v) and not isinstance(v, type):
            continue
        try:
            result[k] = make_var_info(k, v)
        except Exception:
            result[k] = {"name": k, "type_name": "unknown", "value": "<error>", "is_array": False, "elements": None}
    return result

def get_output_so_far():
    return current_output.getvalue()

def tracer(frame, event, arg):
    global step_counter
    if step_counter[0] >= MAX_STEPS:
        return None

    filename = frame.f_code.co_filename
    if filename != "<user_code>":
        return tracer

    lineno = frame.f_lineno
    func_name = frame.f_code.co_name

    step_counter[0] += 1
    step = step_counter[0]

    out_now = get_output_so_far()
    out_delta = out_now[len(output_buffer[0]):]
    if out_delta:
        output_buffer[0] = out_now

    frame_vars = filter_vars(dict(frame.f_locals))
    stack_snapshot = []
    f = frame
    while f is not None:
        if f.f_code.co_filename == "<user_code>":
            stack_snapshot.insert(0, {
                "function_name": f.f_code.co_name if f.f_code.co_name != "<module>" else "<main>",
                "line": f.f_lineno,
                "filename": "<source>",
            })
        f = f.f_back

    if event == "call":
        ev = "call"
        desc = f"Call: {func_name}()" if func_name != "<module>" else "Start"
    elif event == "return":
        ev = "return"
        ret_val = safe_repr(arg) if arg is not None else "None"
        desc = f"Return from {func_name}: {ret_val}"
    elif event == "exception":
        ev = "exception"
        exc_type, exc_val, _ = arg
        desc = f"Exception: {exc_type.__name__}: {exc_val}"
    else:
        ev = "line"
        desc = f"Line {lineno}"

    step_data = {
        "step": step,
        "line": lineno,
        "event_type": ev,
        "variables": frame_vars,
        "call_stack": stack_snapshot,
        "output": out_delta,
        "error": None,
        "function_name": func_name if func_name != "<module>" else None,
        "return_value": safe_repr(arg) if event == "return" else None,
        "description": desc,
    }
    steps.append(step_data)

    return tracer

class CapturingStdout:
    def __init__(self):
        self.buf = io.StringIO()
    def write(self, s):
        current_output.write(s)
        self.buf.write(s)
    def flush(self):
        pass
    def getvalue(self):
        return self.buf.getvalue()

capturing = CapturingStdout()
sys.stdout = capturing
sys.stderr = capturing

USER_CODE = __USER_CODE__
STDIN_DATA = __STDIN_DATA__

import io as _io
sys.stdin = _io.StringIO(STDIN_DATA)

result = {
    "status": "success",
    "stdout": "",
    "stderr": "",
    "exit_code": 0,
    "steps": [],
    "compile_error": None,
    "error_message": None,
    "error_line": None,
}

try:
    code_obj = compile(USER_CODE, "<user_code>", "exec")
    sys.settrace(tracer)
    exec(code_obj, {"__name__": "__main__", "__builtins__": __builtins__})
    sys.settrace(None)
except SyntaxError as e:
    sys.settrace(None)
    result["status"] = "compile_error"
    result["compile_error"] = f"SyntaxError: {e.msg} (line {e.lineno})"
    result["error_line"] = e.lineno
    result["error_message"] = str(e)
except Exception as e:
    sys.settrace(None)
    import traceback as tb
    tb_str = tb.format_exc()
    result["status"] = "error"
    result["error_message"] = f"{type(e).__name__}: {e}"
    result["stderr"] = tb_str
    err_step = {
        "step": step_counter[0] + 1,
        "line": getattr(e, "lineno", None),
        "event_type": "exception",
        "variables": {},
        "call_stack": [],
        "output": "",
        "error": f"{type(e).__name__}: {e}",
        "function_name": None,
        "return_value": None,
        "description": f"Runtime error: {type(e).__name__}: {e}",
    }
    steps.append(err_step)
finally:
    sys.settrace(None)
    result["stdout"] = capturing.getvalue()
    result["steps"] = steps
    result["total_steps"] = len(steps)

sys.stdout = sys.__stdout__
print(json.dumps(result))
'''


def run_python(code: str, stdin: str = "", timeout: int = 10) -> ExecutionResult:
    """Execute Python code with tracing using a subprocess."""
    user_code_json = json.dumps(code)
    stdin_json = json.dumps(stdin)

    tracer_code = TRACER_SCRIPT.replace(
        "__USER_CODE__", user_code_json
    ).replace(
        "__STDIN_DATA__", stdin_json
    )

    with tempfile.NamedTemporaryFile(
        mode="w", suffix=".py", delete=False, prefix="tracelab_py_"
    ) as f:
        f.write(tracer_code)
        script_path = f.name

    try:
        proc_result = subprocess.run(
            [sys.executable, script_path],
            capture_output=True,
            text=True,
            timeout=timeout,
            cwd=tempfile.gettempdir(),
            env={
                "PATH": os.environ.get("PATH", ""),
                "HOME": tempfile.gettempdir(),
                "TMPDIR": tempfile.gettempdir(),
            }
        )

        if proc_result.returncode == 0 and proc_result.stdout.strip():
            try:
                data = json.loads(proc_result.stdout.strip())
                return _build_result(data)
            except json.JSONDecodeError:
                return ExecutionResult(
                    language=Language.python,
                    status="error",
                    stdout=proc_result.stdout,
                    stderr=proc_result.stderr,
                    error_message="Failed to parse execution result",
                )
        else:
            stderr_text = proc_result.stderr or proc_result.stdout or "Unknown error"
            return ExecutionResult(
                language=Language.python,
                status="error",
                stderr=stderr_text,
                error_message=stderr_text[:500],
                exit_code=proc_result.returncode,
            )
    except subprocess.TimeoutExpired:
        return ExecutionResult(
            language=Language.python,
            status="timeout",
            error_message=f"Execution timed out after {timeout} seconds",
        )
    except Exception as e:
        return ExecutionResult(
            language=Language.python,
            status="error",
            error_message=f"Execution failed: {e}",
        )
    finally:
        try:
            os.unlink(script_path)
        except Exception:
            pass


def _build_result(data: dict) -> ExecutionResult:
    steps = []
    for s in data.get("steps", []):
        variables = {}
        for k, v in s.get("variables", {}).items():
            variables[k] = VariableInfo(
                name=v.get("name", k),
                type_name=v.get("type_name", "unknown"),
                value=v.get("value", ""),
                is_array=v.get("is_array", False),
                elements=v.get("elements"),
            )
        call_stack = []
        for frame in s.get("call_stack", []):
            call_stack.append(CallFrame(
                function_name=frame.get("function_name", "?"),
                line=frame.get("line", 0),
                filename=frame.get("filename", "<source>"),
            ))

        ev = s.get("event_type", "line")
        event_map = {
            "line": EventType.line,
            "call": EventType.call,
            "return": EventType.return_,
            "exception": EventType.exception,
            "variable_update": EventType.variable_update,
            "output": EventType.output,
            "error": EventType.error,
            "start": EventType.start,
            "end": EventType.end,
        }
        event_type = event_map.get(ev, EventType.line)

        steps.append(TraceStep(
            step=s.get("step", 0),
            line=s.get("line"),
            event_type=event_type,
            variables=variables,
            call_stack=call_stack,
            output=s.get("output", ""),
            error=s.get("error"),
            function_name=s.get("function_name"),
            return_value=s.get("return_value"),
            description=s.get("description", ""),
        ))

    status_map = {
        "success": "success",
        "error": "error",
        "timeout": "timeout",
        "compile_error": "compile_error",
    }
    status = status_map.get(data.get("status", "error"), "error")

    return ExecutionResult(
        language=Language.python,
        status=status,
        stdout=data.get("stdout", ""),
        stderr=data.get("stderr", ""),
        exit_code=data.get("exit_code", 0),
        steps=steps,
        total_steps=len(steps),
        compile_error=data.get("compile_error"),
        error_message=data.get("error_message"),
        error_line=data.get("error_line"),
    )
