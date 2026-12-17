"""
Input validation and error normalization for TraceLab execution requests.
"""
import re
from typing import Optional
from .models import ExecuteRequest, ExecutionResult, Language

MAX_CODE_BYTES = 50_000
MAX_STDIN_BYTES = 64_000

_C_LINE_COL_RE = re.compile(r":(\d+):(\d+):\s*(?:fatal\s+)?error:")
_C_LINE_RE = re.compile(r":(\d+):\s*(?:fatal\s+)?error:")
_PY_LINE_RE = re.compile(r'File\s+"<source>",\s+line\s+(\d+)')


def validate_execute_request(request: ExecuteRequest) -> Optional[str]:
    """Return an error message if the request is invalid, otherwise None."""
    if not request.code or not request.code.strip():
        return "Code cannot be empty."
    if len(request.code.encode("utf-8", errors="ignore")) > MAX_CODE_BYTES:
        return "Code exceeds maximum allowed size (50 KB)."
    if len(request.stdin.encode("utf-8", errors="ignore")) > MAX_STDIN_BYTES:
        return "Program input exceeds maximum allowed size (64 KB)."
    return None


def extract_error_location(text: str, language: Language) -> tuple[Optional[int], Optional[int]]:
    """Extract (line, column) from compiler or runtime error text when available."""
    if not text:
        return None, None

    if language == Language.c:
        m = _C_LINE_COL_RE.search(text)
        if m:
            return int(m.group(1)), int(m.group(2))
        m_line = _C_LINE_RE.search(text)
        if m_line:
            return int(m_line.group(1)), None
    elif language == Language.python:
        matches = _PY_LINE_RE.findall(text)
        if matches:
            return int(matches[-1]), None

    return None, None


def normalize_execution_result(result: ExecutionResult) -> ExecutionResult:
    """Ensure error_line and error_column are populated consistently."""
    if result.status in ("compile_error", "error"):
        err_text = result.compile_error or result.error_message or result.stderr or ""
        line, col = extract_error_location(err_text, result.language)
        if result.error_line is None and line is not None:
            result.error_line = line
        if getattr(result, "error_column", None) is None and col is not None:
            result.error_column = col
    return result
