"""
Live bidirectional WebSocket execution runners for Python and C.

Python uses an unbuffered subprocess (`python3 -u`) with:
  - stdin/stdout/stderr pipes for real-time streaming
  - a dedicated control/trace pipe (FD 3) for incremental trace_step,
    input_requested, and diagnostic events

C uses a compiled instrumented binary attached to a pseudo-terminal (PTY)
for stdin/stdout (with echo disabled) and a dedicated trace pipe (FD 3)
so printf() prompts without trailing newlines flush immediately before scanf().
"""
from __future__ import annotations

import asyncio
import json
import os
import pty
import re
import shutil
import subprocess
import sys
import tempfile
import termios
import threading
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import WebSocket, WebSocketDisconnect

from .c_engine import COMPILER
from .c_instrumenter import instrument_c_code_with_vars

MAX_INTERACTIVE_STEPS = 600

PYTHON_HARNESS = r'''
import builtins
import io
import json
import os
import sys
import traceback

TRACE_FD = int(os.environ.get("TRACELAB_TRACE_FD", "3"))
ENTRY_FILE = os.environ["TRACELAB_ENTRY_FILE"]
PROJECT_DIR = os.path.realpath(os.environ["TRACELAB_PROJECT_DIR"])
MAX_STEPS = 600

_trace_out = os.fdopen(TRACE_FD, "w", encoding="utf-8", buffering=1)
_step_counter = 0
_prev_vars = {}

SKIP_VARS = frozenset({
    "__name__", "__doc__", "__package__", "__loader__",
    "__spec__", "__builtins__", "__file__", "__cached__",
    "__annotations__", "__build_class__",
})


def _emit(payload: dict) -> None:
    try:
        _trace_out.write(json.dumps(payload) + "\n")
        _trace_out.flush()
    except Exception:
        pass


def _safe_repr(value, depth=0):
    if depth > 3:
        return "..."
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
            items = [_safe_repr(v, depth + 1) for v in value[:20]]
            r = ("[" if isinstance(value, list) else "(") + ", ".join(items) + ("]" if isinstance(value, list) else ")")
            if len(value) > 20:
                r = r[:-1] + f", ...+{len(value) - 20}]"
            return r
        if isinstance(value, dict):
            items = [f"{_safe_repr(k, depth + 1)}: {_safe_repr(v, depth + 1)}" for k, v in list(value.items())[:10]]
            return "{" + ", ".join(items) + "}"
        if isinstance(value, set):
            items = [_safe_repr(v, depth + 1) for v in list(value)[:10]]
            return "{" + ", ".join(items) + "}"
        return repr(value)[:200]
    except Exception:
        return f"<{type(value).__name__}>"


def _snapshot_vars(frame_locals: dict) -> dict:
    global _prev_vars
    result = {}
    for k, v in frame_locals.items():
        if k.startswith("_") or k in SKIP_VARS:
            continue
        if callable(v) and not isinstance(v, type):
            continue
        tname = type(v).__name__
        is_arr = isinstance(v, (list, tuple))
        elements = [_safe_repr(el, 1) for el in list(v)[:50]] if is_arr else None
        val_str = _safe_repr(v)
        prev = _prev_vars.get(k)
        state = "changed" if (prev is not None and prev != val_str) else "assigned"
        result[k] = {
            "name": k,
            "type_name": tname,
            "value": val_str,
            "is_array": is_arr,
            "elements": elements,
            "state": state,
        }
    _prev_vars = {k: info["value"] for k, info in result.items()}
    return result


def _build_stack(frame) -> list:
    frames = []
    cur = frame
    while cur is not None:
        fname = os.path.realpath(cur.f_code.co_filename)
        if fname.startswith(PROJECT_DIR) and os.path.basename(fname) != "_tracelab_runner.py":
            fn = cur.f_code.co_name
            if fn == "<module>":
                fn = os.path.basename(fname)
            frames.append({
                "function_name": fn,
                "line": cur.f_lineno,
                "filename": os.path.basename(fname),
            })
        cur = cur.f_back
    frames.reverse()
    return frames


def _tracer(frame, event, arg):
    global _step_counter
    fname = os.path.realpath(frame.f_code.co_filename)
    if not fname.startswith(PROJECT_DIR) or os.path.basename(fname) == "_tracelab_runner.py":
        return None
    if _step_counter >= MAX_STEPS:
        return None

    if event not in ("line", "call", "return", "exception"):
        return _tracer

    _step_counter += 1
    fn = frame.f_code.co_name
    if fn == "<module>":
        fn = os.path.basename(fname)

    err_msg = None
    ret_val = None
    if event == "return":
        ret_val = _safe_repr(arg)
    elif event == "exception" and arg:
        exc_type, exc_val, _ = arg
        err_msg = f"{exc_type.__name__}: {exc_val}"

    _emit({
        "type": "trace_step",
        "step": {
            "step": _step_counter,
            "line": frame.f_lineno,
            "event_type": event,
            "variables": _snapshot_vars(frame.f_locals),
            "call_stack": _build_stack(frame),
            "output": "",
            "error": err_msg,
            "function_name": fn,
            "return_value": ret_val,
            "description": "",
        },
    })
    return _tracer


_req_seq = 0


def _interactive_input(prompt=""):
    global _req_seq
    _req_seq += 1
    prompt_str = "" if prompt is None else str(prompt)
    if prompt_str:
        sys.stdout.write(prompt_str)
        sys.stdout.flush()

    caller = sys._getframe(1)
    src_line = caller.f_lineno if caller else None
    _emit({
        "type": "input_requested",
        "requestId": f"py-req-{_req_seq}",
        "prompt": prompt_str,
        "sourceLine": src_line,
    })

    line = sys.stdin.readline()
    if line == "":
        raise EOFError("EOF when reading a line")
    return line.rstrip("\r\n")


builtins.input = _interactive_input

with open(ENTRY_FILE, "r", encoding="utf-8") as f:
    source_code = f.read()

try:
    compiled = compile(source_code, os.path.basename(ENTRY_FILE), "exec")
except SyntaxError as exc:
    _emit({
        "type": "diagnostic",
        "severity": "error",
        "message": f"{exc.__class__.__name__}: {exc.msg}",
        "line": exc.lineno,
        "column": exc.offset,
    })
    traceback.print_exc(file=sys.stderr)
    sys.exit(1)

sys.path.insert(0, PROJECT_DIR)
exec_globals = {"__name__": "__main__", "__file__": ENTRY_FILE}

sys.settrace(_tracer)
try:
    exec(compiled, exec_globals)
except ModuleNotFoundError as exc:
    pkg = getattr(exc, "name", None) or str(exc)
    _emit({
        "type": "diagnostic",
        "severity": "error",
        "message": f"`{pkg}` is not available in this TraceLab runtime.",
        "line": traceback.extract_tb(exc.__traceback__)[-1].lineno if exc.__traceback__ else None,
    })
    traceback.print_exc(file=sys.stderr)
    sys.exit(1)
except Exception as exc:
    tb = traceback.extract_tb(exc.__traceback__)
    user_frames = [fr for fr in tb if os.path.basename(fr.filename) != "_tracelab_runner.py"]
    err_line = user_frames[-1].lineno if user_frames else None
    _emit({
        "type": "diagnostic",
        "severity": "error",
        "message": f"{exc.__class__.__name__}: {exc}",
        "line": err_line,
    })
    traceback.print_exc(file=sys.stderr)
    sys.exit(1)
finally:
    sys.settrace(None)
'''


_C_DIAG_RE = re.compile(r'^.*?:(\d+):(?:(\d+):)?\s*(warning|error|fatal error):\s*(.+)$', re.MULTILINE)


def _parse_c_diagnostics(stderr: str) -> List[Dict[str, Any]]:
    diags: List[Dict[str, Any]] = []
    for m in _C_DIAG_RE.finditer(stderr):
        sev = "warning" if m.group(3) == "warning" else "error"
        diags.append({
            "type": "diagnostic",
            "severity": sev,
            "message": m.group(4).strip(),
            "line": int(m.group(1)),
            "column": int(m.group(2)) if m.group(2) else None,
        })
    if not diags and stderr.strip():
        diags.append({
            "type": "diagnostic",
            "severity": "error",
            "message": stderr.strip().splitlines()[0],
        })
    return diags


class LiveSession:
    def __init__(self, websocket: WebSocket, session_id: str) -> None:
        self.ws = websocket
        self.session_id = session_id
        self.proc: Optional[subprocess.Popen] = None
        self.master_fd: Optional[int] = None
        self.cancelled = False
        self.timed_out = False
        self._send_lock = asyncio.Lock()

    async def send_event(self, event: Dict[str, Any]) -> None:
        async with self._send_lock:
            try:
                await self.ws.send_json(event)
            except Exception:
                pass

    def write_stdin(self, text: str) -> bool:
        data = (text + "\n").encode("utf-8")
        try:
            if self.master_fd is not None:
                os.write(self.master_fd, data)
                return True
            if self.proc and self.proc.stdin and not self.proc.stdin.closed:
                self.proc.stdin.write(data)
                self.proc.stdin.flush()
                return True
        except Exception:
            return False
        return False

    def cancel(self) -> None:
        self.cancelled = True
        if self.proc and self.proc.poll() is None:
            try:
                self.proc.kill()
            except Exception:
                pass
        if self.master_fd is not None:
            try:
                os.close(self.master_fd)
            except Exception:
                pass
            self.master_fd = None


async def handle_live_execution(websocket: WebSocket) -> None:
    await websocket.accept()
    session: Optional[LiveSession] = None
    run_task: Optional[asyncio.Task] = None

    try:
        while True:
            raw = await websocket.receive_text()
            msg = json.loads(raw)
            mtype = msg.get("type")

            if mtype == "start":
                if session:
                    session.cancel()
                if run_task and not run_task.done():
                    run_task.cancel()

                session_id = str(uuid.uuid4())
                session = LiveSession(websocket, session_id)
                language = msg.get("language", "python")
                file_id = msg.get("fileId", "main")
                entry_name = msg.get("entryName") or ("main.c" if language == "c" else "main.py")
                code = msg.get("code", "")
                project_files: Dict[str, str] = msg.get("projectFiles") or {}
                timeout_sec = int(msg.get("timeout", 60))
                initial_stdin = msg.get("initialStdin")

                await session.send_event({
                    "type": "session_started",
                    "sessionId": session_id,
                    "language": language,
                    "fileId": file_id,
                })

                if language == "python":
                    run_task = asyncio.create_task(
                        _run_python_session(session, entry_name, code, project_files, timeout_sec, initial_stdin)
                    )
                elif language == "c":
                    run_task = asyncio.create_task(
                        _run_c_session(session, entry_name, code, project_files, timeout_sec, initial_stdin)
                    )
                else:
                    await session.send_event({
                        "type": "diagnostic",
                        "severity": "error",
                        "message": f"Unsupported language: {language}",
                    })
                    await session.send_event({"type": "process_exited", "exitCode": 1})

            elif mtype == "stdin" and session:
                text = str(msg.get("text", ""))
                req_id = str(msg.get("requestId", ""))
                if session.write_stdin(text):
                    await session.send_event({
                        "type": "input_received",
                        "requestId": req_id,
                        "text": text,
                    })

            elif mtype == "cancel" and session:
                session.cancel()
                await session.send_event({"type": "process_cancelled"})

    except WebSocketDisconnect:
        if session:
            session.cancel()
        if run_task and not run_task.done():
            run_task.cancel()


def _write_project_files(tmpdir: str, entry_name: str, code: str, project_files: Dict[str, str]) -> str:
    for rel_name, content in project_files.items():
        safe_name = os.path.basename(rel_name)
        if not safe_name:
            continue
        target = os.path.join(tmpdir, safe_name)
        with open(target, "w", encoding="utf-8") as f:
            f.write(content)
    entry_path = os.path.join(tmpdir, os.path.basename(entry_name))
    with open(entry_path, "w", encoding="utf-8") as f:
        f.write(code)
    return entry_path


async def _run_python_session(
    session: LiveSession,
    entry_name: str,
    code: str,
    project_files: Dict[str, str],
    timeout_sec: int,
    initial_stdin: Optional[str],
) -> None:
    tmpdir = tempfile.mkdtemp(prefix="tracelab_py_live_")
    loop = asyncio.get_running_loop()
    trace_r, trace_w = os.pipe()

    try:
        entry_path = _write_project_files(tmpdir, entry_name, code, project_files)
        runner_path = os.path.join(tmpdir, "_tracelab_runner.py")
        with open(runner_path, "w", encoding="utf-8") as f:
            f.write(PYTHON_HARNESS)

        env = {
            "PATH": os.environ.get("PATH", ""),
            "HOME": tmpdir,
            "TMPDIR": tmpdir,
            "TRACELAB_TRACE_FD": str(trace_w),
            "TRACELAB_ENTRY_FILE": entry_path,
            "TRACELAB_PROJECT_DIR": tmpdir,
            "PYTHONUNBUFFERED": "1",
        }

        proc = subprocess.Popen(
            [sys.executable, "-u", runner_path],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            cwd=tmpdir,
            env=env,
            pass_fds=(trace_w,),
        )
        os.close(trace_w)
        session.proc = proc

        if initial_stdin:
            for line in initial_stdin.splitlines():
                session.write_stdin(line)

        def pump_stream(fd_or_stream, kind: str) -> None:
            try:
                while True:
                    chunk = fd_or_stream.read1(1024) if hasattr(fd_or_stream, "read1") else fd_or_stream.read(1024)
                    if not chunk:
                        break
                    text = chunk.decode("utf-8", errors="replace")
                    asyncio.run_coroutine_threadsafe(
                        session.send_event({"type": kind, "text": text}),
                        loop,
                    )
            except Exception:
                pass

        def pump_trace(r_fd: int) -> None:
            try:
                with os.fdopen(r_fd, "r", encoding="utf-8", errors="replace") as f:
                    for line in f:
                        line = line.strip()
                        if not line:
                            continue
                        try:
                            ev = json.loads(line)
                            asyncio.run_coroutine_threadsafe(session.send_event(ev), loop)
                        except json.JSONDecodeError:
                            pass
            except Exception:
                pass

        t_out = threading.Thread(target=pump_stream, args=(proc.stdout, "stdout"), daemon=True)
        t_err = threading.Thread(target=pump_stream, args=(proc.stderr, "stderr"), daemon=True)
        t_tr = threading.Thread(target=pump_trace, args=(trace_r,), daemon=True)
        t_out.start()
        t_err.start()
        t_tr.start()

        try:
            exit_code = await asyncio.wait_for(loop.run_in_executor(None, proc.wait), timeout=timeout_sec)
        except asyncio.TimeoutError:
            session.timed_out = True
            proc.kill()
            await session.send_event({"type": "process_timed_out", "timeoutSeconds": timeout_sec})
            return

        t_out.join(timeout=1.0)
        t_err.join(timeout=1.0)
        t_tr.join(timeout=1.0)

        if not session.cancelled and not session.timed_out:
            await session.send_event({"type": "process_exited", "exitCode": exit_code})
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)


async def _run_c_session(
    session: LiveSession,
    entry_name: str,
    code: str,
    project_files: Dict[str, str],
    timeout_sec: int,
    initial_stdin: Optional[str],
) -> None:
    if not COMPILER:
        await session.send_event({
            "type": "diagnostic",
            "severity": "error",
            "message": "C compiler (gcc/clang) not found on this system.",
        })
        await session.send_event({"type": "process_exited", "exitCode": 1})
        return

    tmpdir = tempfile.mkdtemp(prefix="tracelab_c_live_")
    loop = asyncio.get_running_loop()

    try:
        entry_path = _write_project_files(tmpdir, entry_name, code, project_files)
        extra_c_files = [
            os.path.join(tmpdir, os.path.basename(k))
            for k in project_files
            if k.endswith(".c") and os.path.basename(k) != os.path.basename(entry_name)
        ]

        # Step 1: Compile unmodified code first for accurate diagnostics
        orig_bin = os.path.join(tmpdir, "prog_orig")
        comp_res = await loop.run_in_executor(
            None,
            lambda: subprocess.run(
                [COMPILER, entry_path, *extra_c_files, "-o", orig_bin],
                capture_output=True,
                text=True,
                timeout=15,
                cwd=tmpdir,
            ),
        )
        if comp_res.returncode != 0:
            err_text = comp_res.stderr or comp_res.stdout or "Compilation failed"
            await session.send_event({"type": "stderr", "text": err_text})
            for d in _parse_c_diagnostics(err_text):
                await session.send_event(d)
            await session.send_event({"type": "process_exited", "exitCode": comp_res.returncode})
            return

        # Step 2: Instrument entry file and compile interactive binary
        instrumented_src = instrument_c_code_with_vars(code)
        instr_path = os.path.join(tmpdir, f"_instr_{os.path.basename(entry_name)}")
        with open(instr_path, "w", encoding="utf-8") as f:
            f.write(instrumented_src)

        run_bin = os.path.join(tmpdir, "prog_live")
        instr_comp = await loop.run_in_executor(
            None,
            lambda: subprocess.run(
                [COMPILER, instr_path, *extra_c_files, "-o", run_bin, "-w"],
                capture_output=True,
                text=True,
                timeout=15,
                cwd=tmpdir,
            ),
        )
        if instr_comp.returncode != 0:
            # Fallback to original binary if instrumentation could not compile complex syntax
            run_bin = orig_bin

        master_fd, slave_fd = pty.openpty()
        # Disable terminal ECHO on slave so user input is not echoed twice
        attrs = termios.tcgetattr(slave_fd)
        attrs[3] = attrs[3] & ~termios.ECHO
        termios.tcsetattr(slave_fd, termios.TCSANOW, attrs)
        session.master_fd = master_fd

        trace_r, trace_w = os.pipe()
        env = {
            "PATH": os.environ.get("PATH", ""),
            "HOME": tmpdir,
            "TMPDIR": tmpdir,
            "TRACE_OUTPUT_FD": str(trace_w),
        }

        proc = subprocess.Popen(
            [run_bin],
            stdin=slave_fd,
            stdout=slave_fd,
            stderr=subprocess.PIPE,
            cwd=tmpdir,
            env=env,
            pass_fds=(trace_w,),
        )
        os.close(slave_fd)
        os.close(trace_w)
        session.proc = proc

        if initial_stdin:
            for line in initial_stdin.splitlines():
                session.write_stdin(line)

        def pump_pty() -> None:
            try:
                while True:
                    chunk = os.read(master_fd, 1024)
                    if not chunk:
                        break
                    text = chunk.decode("utf-8", errors="replace").replace("\r\n", "\n")
                    asyncio.run_coroutine_threadsafe(
                        session.send_event({"type": "stdout", "text": text}),
                        loop,
                    )
            except OSError:
                pass

        def pump_stderr() -> None:
            try:
                while True:
                    chunk = proc.stderr.read1(1024) if hasattr(proc.stderr, "read1") else proc.stderr.read(1024)
                    if not chunk:
                        break
                    text = chunk.decode("utf-8", errors="replace")
                    asyncio.run_coroutine_threadsafe(
                        session.send_event({"type": "stderr", "text": text}),
                        loop,
                    )
            except Exception:
                pass

        def pump_c_trace() -> None:
            step_num = 0
            req_seq = 0
            prev_vars: Dict[str, str] = {}
            try:
                with os.fdopen(trace_r, "r", encoding="utf-8", errors="replace") as f:
                    for line in f:
                        line = line.strip()
                        if not line:
                            continue
                        try:
                            data = json.loads(line)
                        except json.JSONDecodeError:
                            continue

                        ev_kind = data.get("event")
                        if ev_kind == "input_requested":
                            req_seq += 1
                            asyncio.run_coroutine_threadsafe(
                                session.send_event({
                                    "type": "input_requested",
                                    "requestId": f"c-req-{req_seq}",
                                    "sourceLine": data.get("line"),
                                }),
                                loop,
                            )
                        elif ev_kind in ("line", "call", "return"):
                            step_num += 1
                            raw_vars = data.get("variables") or {}
                            norm_vars = {}
                            for k, v in raw_vars.items():
                                vstate = v.get("state")
                                if vstate != "uninitialized":
                                    prev = prev_vars.get(k)
                                    vstate = "changed" if (prev is not None and prev != v.get("value")) else "assigned"
                                    prev_vars[k] = v.get("value", "")
                                norm_vars[k] = {
                                    "name": v.get("name", k),
                                    "type_name": v.get("type_name", "int"),
                                    "value": v.get("value", ""),
                                    "is_array": bool(v.get("is_array", False)),
                                    "elements": v.get("elements"),
                                    "state": vstate,
                                }

                            step_payload = {
                                "step": step_num,
                                "line": data.get("line"),
                                "event_type": ev_kind,
                                "variables": norm_vars,
                                "call_stack": data.get("call_stack") or [],
                                "output": "",
                                "function_name": data.get("fn"),
                                "description": "",
                            }
                            asyncio.run_coroutine_threadsafe(
                                session.send_event({"type": "trace_step", "step": step_payload}),
                                loop,
                            )
            except Exception:
                pass

        t_pty = threading.Thread(target=pump_pty, daemon=True)
        t_err = threading.Thread(target=pump_stderr, daemon=True)
        t_tr = threading.Thread(target=pump_c_trace, daemon=True)
        t_pty.start()
        t_err.start()
        t_tr.start()

        try:
            exit_code = await asyncio.wait_for(loop.run_in_executor(None, proc.wait), timeout=timeout_sec)
        except asyncio.TimeoutError:
            session.timed_out = True
            proc.kill()
            await session.send_event({"type": "process_timed_out", "timeoutSeconds": timeout_sec})
            return

        if session.master_fd is not None:
            try:
                os.close(session.master_fd)
            except OSError:
                pass
            session.master_fd = None

        t_pty.join(timeout=1.0)
        t_err.join(timeout=1.0)
        t_tr.join(timeout=1.0)

        if not session.cancelled and not session.timed_out:
            if exit_code < 0:
                await session.send_event({
                    "type": "diagnostic",
                    "severity": "error",
                    "message": f"Program terminated abnormally with signal {-exit_code}",
                })
            await session.send_event({"type": "process_exited", "exitCode": exit_code})
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)
