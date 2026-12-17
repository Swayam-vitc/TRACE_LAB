"""
TraceLab FastAPI backend.
"""
from fastapi import FastAPI, HTTPException, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import traceback
import logging

from .models import ExecuteRequest, ExecutionResult, Language, LeetCodeVerifyRequest
from .python_engine import run_python
from .c_engine import run_c
from .validators import validate_execute_request, normalize_execution_result
from .leetcode_service import verify_leetcode_username, LeetCodeVerifyResponse
from .live_runner import handle_live_execution

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("tracelab")

app = FastAPI(
    title="TraceLab API",
    description="Code execution and tracing engine for TraceLab",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def root():
    return {"message": "TraceLab API", "version": "1.0.0"}


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/execute", response_model=ExecutionResult)
async def execute(request: ExecuteRequest):
    """Execute code and return execution trace."""
    logger.info(f"Execute request: language={request.language}, code_len={len(request.code)}")

    validation_error = validate_execute_request(request)
    if validation_error:
        raise HTTPException(status_code=400, detail=validation_error)

    try:
        if request.language == Language.python:
            result = run_python(
                code=request.code,
                stdin=request.stdin,
                timeout=request.timeout,
            )
        elif request.language == Language.c:
            result = run_c(
                code=request.code,
                stdin=request.stdin,
                timeout=request.timeout,
            )
        else:
            raise HTTPException(status_code=400, detail=f"Unsupported language: {request.language}")

        return normalize_execution_result(result)

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Execution error: {traceback.format_exc()}")
        return ExecutionResult(
            language=request.language,
            status="error",
            error_message=f"Internal execution error: {str(e)}",
        )


@app.post("/leetcode/verify", response_model=LeetCodeVerifyResponse)
async def verify_leetcode(request: LeetCodeVerifyRequest):
    """Verify a public LeetCode username and return available public profile data."""
    return verify_leetcode_username(request.username)


@app.get("/leetcode/profile/{username}", response_model=LeetCodeVerifyResponse)
async def get_leetcode_profile(username: str):
    """Retrieve public LeetCode profile data for a verified username."""
    return verify_leetcode_username(username)


@app.websocket("/ws/execute")
async def ws_execute(websocket: WebSocket):
    """Bidirectional live execution stream for C and Python programs."""
    await handle_live_execution(websocket)
