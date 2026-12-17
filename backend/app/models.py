from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any, Literal
from enum import Enum

class Language(str, Enum):
    python = "python"
    c = "c"

class EventType(str, Enum):
    line = "line"
    call = "call"
    return_ = "return"
    exception = "exception"
    variable_update = "variable_update"
    output = "output"
    error = "error"
    start = "start"
    end = "end"

VariableState = Literal["uninitialized", "assigned", "changed", "out_of_scope"]

class VariableInfo(BaseModel):
    name: str
    type_name: str
    value: str  # always string representation
    is_array: bool = False
    elements: Optional[List[str]] = None  # for arrays/lists
    state: VariableState = "assigned"

class CallFrame(BaseModel):
    function_name: str
    line: int
    filename: str = "<source>"

class TraceStep(BaseModel):
    step: int
    line: Optional[int] = None
    event_type: EventType
    variables: Dict[str, VariableInfo] = Field(default_factory=dict)
    call_stack: List[CallFrame] = Field(default_factory=list)
    output: str = ""
    error: Optional[str] = None
    function_name: Optional[str] = None
    return_value: Optional[str] = None
    description: str = ""

class ExecutionResult(BaseModel):
    language: Language
    status: Literal["success", "error", "timeout", "compile_error"]
    stdout: str = ""
    stderr: str = ""
    exit_code: Optional[int] = None
    steps: List[TraceStep] = Field(default_factory=list)
    total_steps: int = 0
    compile_error: Optional[str] = None
    error_message: Optional[str] = None
    error_line: Optional[int] = None
    error_column: Optional[int] = None

class ExecuteRequest(BaseModel):
    language: Language
    code: str
    stdin: str = ""
    timeout: int = Field(default=10, ge=1, le=30)

class LeetCodeVerifyRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=64)
