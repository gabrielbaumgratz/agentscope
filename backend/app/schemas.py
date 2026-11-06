"""Pydantic request/response models."""
import re
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

SpanKind = Literal["agent", "llm", "tool", "retriever", "chain", "custom"]
SpanStatus = Literal["ok", "error", "running"]
_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---- auth / projects -------------------------------------------------------
class RegisterIn(BaseModel):
    email: str = Field(max_length=255)
    password: str = Field(min_length=8, max_length=128)
    name: str = Field(default="", max_length=120)

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        v = v.strip().lower()
        if not _EMAIL.match(v):
            raise ValueError("invalid email")
        return v


class LoginIn(BaseModel):
    email: str
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(ORM):
    id: int
    email: str
    name: str


class ProjectIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)


class ProjectOut(ORM):
    id: int
    name: str
    created_at: datetime
    role: str | None = None


class MemberIn(BaseModel):
    email: str
    role: Literal["viewer", "editor", "owner"] = "viewer"


class MemberOut(BaseModel):
    user_id: int
    email: str
    name: str
    role: str


class ApiKeyIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    scopes: list[Literal["ingest", "read", "admin"]] = ["ingest"]


class ApiKeyOut(ORM):
    id: int
    name: str
    prefix: str
    scopes: list[str]
    created_at: datetime
    last_used_at: datetime | None
    revoked_at: datetime | None


class ApiKeyCreated(ApiKeyOut):
    key: str  # plaintext, returned exactly once


# ---- ingest ----------------------------------------------------------------
class SpanIn(BaseModel):
    span_id: str = Field(min_length=1, max_length=64)
    trace_id: str = Field(min_length=1, max_length=64)
    parent_span_id: str | None = Field(default=None, max_length=64)
    name: str = Field(min_length=1, max_length=255)
    kind: SpanKind = "custom"
    status: SpanStatus = "ok"
    start_time: datetime
    end_time: datetime | None = None
    model: str | None = Field(default=None, max_length=128)
    tool_name: str | None = Field(default=None, max_length=128)
    input: Any = None
    output: Any = None
    error: str | None = None
    input_tokens: int | None = Field(default=None, ge=0)
    output_tokens: int | None = Field(default=None, ge=0)
    cost_usd: float | None = Field(default=None, ge=0)
    attributes: dict[str, Any] = {}


class TraceIn(BaseModel):
    trace_id: str = Field(min_length=1, max_length=64)
    name: str | None = Field(default=None, max_length=255)
    environment: str | None = Field(default=None, max_length=64)
    prompt_version: str | None = Field(default=None, max_length=64)
    session_id: str | None = Field(default=None, max_length=128)
    user_ref: str | None = Field(default=None, max_length=128)
    tags: list[str] = []
    metadata: dict[str, Any] = {}
    input: Any = None
    output: Any = None


class IngestBatch(BaseModel):
    traces: list[TraceIn] = []
    spans: list[SpanIn] = []


class IngestResult(BaseModel):
    accepted_spans: int
    traces: list[str]


# ---- read models -----------------------------------------------------------
class SpanOut(ORM):
    span_id: str
    parent_span_id: str | None
    name: str
    kind: str
    status: str
    started_at: datetime
    ended_at: datetime | None
    duration_ms: float | None
    model: str | None
    tool_name: str | None
    input: Any
    output: Any
    error: str | None
    input_tokens: int
    output_tokens: int
    cost_usd: float
    attributes: dict[str, Any]


class IssueOut(ORM):
    id: int
    trace_pk: int
    type: str
    severity: str
    message: str
    span_ids: list[str]
    details: dict[str, Any]
    status: str
    created_at: datetime
    trace_id: str | None = None
    trace_name: str | None = None


class IssuePatch(BaseModel):
    status: Literal["open", "resolved", "ignored"]


class EvalResultOut(BaseModel):
    id: int
    rule_id: int | None
    rule_name: str | None
    source: str
    passed: bool
    score: float
    detail: str
    created_at: datetime


class TraceSummary(ORM):
    trace_id: str
    name: str
    status: str
    environment: str | None
    prompt_version: str | None
    model: str | None
    tags: list[str]
    started_at: datetime
    duration_ms: float | None
    input_tokens: int
    output_tokens: int
    cost_usd: float
    span_count: int
    llm_calls: int
    tool_calls: int
    error_count: int
    issue_count: int


class TraceDetail(TraceSummary):
    session_id: str | None
    user_ref: str | None
    meta: dict[str, Any]
    input: Any
    output: Any
    ended_at: datetime | None
    spans: list[SpanOut]
    issues: list[IssueOut]
    evals: list[EvalResultOut]


class TracePage(BaseModel):
    items: list[TraceSummary]
    total: int
    limit: int
    offset: int


# ---- evals -----------------------------------------------------------------
EVAL_KINDS = (
    "contains",
    "not_contains",
    "regex",
    "json_valid",
    "min_length",
    "max_length",
    "max_latency_ms",
    "max_cost_usd",
    "no_errors",
    "llm_judge",
)


class EvalRuleIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    kind: Literal[
        "contains", "not_contains", "regex", "json_valid", "min_length", "max_length",
        "max_latency_ms", "max_cost_usd", "no_errors", "llm_judge",
    ]
    config: dict[str, Any] = {}
    enabled: bool = True


class EvalRuleOut(ORM):
    id: int
    name: str
    kind: str
    config: dict[str, Any]
    enabled: bool
    created_at: datetime


class FeedbackIn(BaseModel):
    score: float = Field(ge=0, le=1)
    comment: str = Field(default="", max_length=2000)


class EvalRunIn(BaseModel):
    trace_ids: list[str] | None = None  # None => latest `limit` traces
    limit: int = Field(default=100, ge=1, le=1000)


# ---- replay ----------------------------------------------------------------
class ReplayIn(BaseModel):
    span_id: str | None = None  # default: first llm span
    model: str | None = None
    system_prompt: str | None = None  # replaces/prepends the system message
    temperature: float | None = Field(default=None, ge=0, le=2)
    save: bool = True


class ReplayOut(BaseModel):
    span_id: str
    original_output: Any
    new_output: Any
    model: str
    latency_ms: float
    input_tokens: int
    output_tokens: int
    cost_usd: float
    changed: bool
    saved_trace_id: str | None
