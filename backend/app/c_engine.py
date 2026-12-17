"""
C execution engine using Clang + source instrumentation.

Captures:
- Real Clang compilation diagnostic messages
- Real program execution (stdout, stderr, exit code)
- Line-level step events
- Variable values (integers, floats, doubles, characters, strings, pointers, arrays)
- Function call stack frames
"""
import os
import re
import subprocess
import tempfile
import json
import sys
import shutil
from pathlib import Path
from .models import (
    ExecutionResult, TraceStep, VariableInfo, CallFrame,
    Language, EventType
)
from .c_instrumenter import instrument_c_code_with_vars


def find_compiler():
    for name in ["gcc", "cc", "clang"]:
        path = shutil.which(name)
        if path:
            return path
    return None


COMPILER = find_compiler()
MAX_TRACE_STEPS = 500


def compile_c(source: str, output_path: str, extra_flags: list = None) -> tuple:
    """Compile C source. Returns (success, error_message)."""
    if not COMPILER:
        return False, "C compiler (gcc/clang) not found on this system."

    with tempfile.NamedTemporaryFile(
        mode="w", suffix=".c", delete=False, prefix="tracelab_c_"
    ) as f:
        f.write(source)
        src_path = f.name

    try:
        flags = [COMPILER, src_path, "-o", output_path, "-w"]
        if extra_flags:
            flags.extend(extra_flags)

        result = subprocess.run(
            flags,
            capture_output=True,
            text=True,
            timeout=15,
        )

        if result.returncode != 0:
            return False, (result.stderr or result.stdout or "Compilation failed")
        return True, ""
    except subprocess.TimeoutExpired:
        return False, "Compilation timed out"
    except Exception as e:
        return False, f"Compiler error: {e}"
    finally:
        try:
            os.unlink(src_path)
        except Exception:
            pass


def run_c(code: str, stdin: str = "", timeout: int = 10) -> ExecutionResult:
    """
    Execute C code with variable tracing.

    Steps:
    1. Compile original source (to capture real compilation errors).
    2. If successful, run original binary to get exact stdout/stderr/exit_code.
    3. Instrument source with variable and call stack tracking.
    4. Compile instrumented source and run with TRACE_OUTPUT_FILE.
    5. Parse trace file to build rich TraceStep list with variables and call stack.
    """
    if not COMPILER:
        return ExecutionResult(
            language=Language.c,
            status="error",
            error_message="C compiler not found. Please install GCC or Clang.",
        )

    tmpdir = tempfile.mkdtemp(prefix="tracelab_")

    try:
        # Step 1: Compile original source
        orig_binary = os.path.join(tmpdir, "prog_orig")
        ok, compile_err = compile_c(code, orig_binary)

        if not ok:
            err_line = _extract_error_line(compile_err)
            return ExecutionResult(
                language=Language.c,
                status="compile_error",
                compile_error=compile_err,
                error_message=compile_err,
                error_line=err_line,
                steps=[TraceStep(
                    step=1,
                    line=err_line,
                    event_type=EventType.error,
                    description="Compilation failed",
                    error=compile_err,
                )],
                total_steps=1,
            )

        # Step 2: Run original binary - real execution
        run_env = {
            "PATH": os.environ.get("PATH", ""),
            "HOME": tmpdir,
            "TMPDIR": tmpdir,
        }

        try:
            run_result = subprocess.run(
                [orig_binary],
                input=stdin,
                capture_output=True,
                text=True,
                timeout=timeout,
                cwd=tmpdir,
                env=run_env,
            )
            stdout = run_result.stdout
            stderr = run_result.stderr
            exit_code = run_result.returncode

            if exit_code != 0:
                status = "error"
                if stderr:
                    error_msg = stderr[:500]
                elif exit_code < 0:
                    error_msg = f"Program terminated by signal {-exit_code}"
                else:
                    error_msg = f"Program exited with code {exit_code}"
            else:
                status = "success"
                error_msg = None

        except subprocess.TimeoutExpired:
            return ExecutionResult(
                language=Language.c,
                status="timeout",
                error_message=f"Execution timed out after {timeout} seconds",
            )

        # Step 3: Instrument source with variable and call stack tracing
        trace_file = os.path.join(tmpdir, "trace.jsonl")
        steps = []

        try:
            instrumented_source = instrument_c_code_with_vars(code)
            instr_binary = os.path.join(tmpdir, "prog_instr")
            instr_ok, instr_err = compile_c(instrumented_source, instr_binary)

            if instr_ok:
                try:
                    subprocess.run(
                        [instr_binary],
                        input=stdin,
                        capture_output=True,
                        text=True,
                        timeout=timeout,
                        cwd=tmpdir,
                        env={**run_env, "TRACE_OUTPUT_FILE": trace_file},
                    )

                    if os.path.exists(trace_file):
                        steps = _parse_trace_file(trace_file)
                except subprocess.TimeoutExpired:
                    steps = [TraceStep(
                        step=1,
                        event_type=EventType.error,
                        description="Tracing timed out",
                        error="Execution timed out during tracing",
                    )]
                except Exception:
                    steps = []
        except Exception:
            steps = []

        # Fallback if instrumented execution produced no steps
        if not steps:
            steps = _make_minimal_steps(stdout, stderr, exit_code)

        # Append output step if there's output
        if stdout or stderr:
            output_step = TraceStep(
                step=len(steps) + 1,
                event_type=EventType.output,
                output=stdout,
                description="Program output",
                error=stderr if stderr else None,
            )
            steps.append(output_step)

        # Add end step
        steps.append(TraceStep(
            step=len(steps) + 1,
            event_type=EventType.end,
            description=f"Program ended with exit code {exit_code}",
            error=error_msg if status == "error" else None,
        ))

        return ExecutionResult(
            language=Language.c,
            status=status,
            stdout=stdout,
            stderr=stderr,
            exit_code=exit_code,
            steps=steps[:MAX_TRACE_STEPS],
            total_steps=len(steps),
            error_message=error_msg,
        )

    finally:
        try:
            shutil.rmtree(tmpdir, ignore_errors=True)
        except Exception:
            pass


def _parse_trace_file(path: str) -> list[TraceStep]:
    """Parse JSONL trace file containing lines, call stack, and variables."""
    steps = []
    try:
        with open(path) as f:
            for lineno, line in enumerate(f):
                if lineno >= MAX_TRACE_STEPS:
                    break
                line = line.strip()
                if not line:
                    continue
                try:
                    data = json.loads(line)
                    ev = data.get("event", "line")
                    event_map = {
                        "line": EventType.line,
                        "call": EventType.call,
                        "return": EventType.return_,
                    }
                    event_type = event_map.get(ev, EventType.line)
                    fn_name = data.get("fn")
                    src_line = data.get("line")
                    desc = f"Line {src_line}" if src_line else "Line"
                    if ev == "call" and fn_name:
                        desc = f"Call: {fn_name}()"
                    elif ev == "return" and fn_name:
                        desc = f"Return from {fn_name}"

                    # Parse variables
                    variables = {}
                    for var_name, var_data in data.get("variables", {}).items():
                        variables[var_name] = VariableInfo(
                            name=var_data.get("name", var_name),
                            type_name=var_data.get("type_name", "unknown"),
                            value=str(var_data.get("value", "")),
                            is_array=var_data.get("is_array", False),
                            elements=var_data.get("elements"),
                        )

                    # Parse call stack
                    call_stack = []
                    for frame_data in data.get("call_stack", []):
                        call_stack.append(CallFrame(
                            function_name=frame_data.get("function_name", "<main>"),
                            line=frame_data.get("line", 0),
                            filename=frame_data.get("filename", "<source>"),
                        ))

                    steps.append(TraceStep(
                        step=data.get("step", len(steps) + 1),
                        line=src_line,
                        event_type=event_type,
                        variables=variables,
                        call_stack=call_stack,
                        description=desc,
                        function_name=fn_name,
                    ))
                except json.JSONDecodeError:
                    continue
    except Exception:
        pass
    return steps


def _make_minimal_steps(stdout: str, stderr: str, exit_code: int) -> list:
    """Create minimal trace steps when instrumentation failed."""
    return [TraceStep(
        step=1,
        event_type=EventType.start,
        description="Program execution started",
    )]


def _extract_error_line(error_msg: str) -> int | None:
    """Extract line number from compiler error message."""
    match = re.search(r":(\d+):", error_msg)
    if match:
        try:
            return int(match.group(1))
        except ValueError:
            pass
    return None
