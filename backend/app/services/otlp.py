"""OTLP (OpenTelemetry) -> AgentScope mapping.

Understands the OpenTelemetry GenAI semantic conventions plus OpenInference / Traceloop
span-kind attributes, so any OTel-instrumented LLM app can report here with zero SDK.
"""
import base64
import json
from datetime import UTC, datetime, timedelta
from typing import Any

from ..schemas import IngestBatch, SpanIn, TraceIn

EPOCH = datetime(1970, 1, 1, tzinfo=UTC)
_KIND_MAP = {
    "chat": "llm", "text_completion": "llm", "generate_content": "llm", "completion": "llm",
    "embeddings": "llm", "execute_tool": "tool", "invoke_agent": "agent", "create_agent": "agent",
    "llm": "llm", "tool": "tool", "agent": "agent", "retriever": "retriever", "chain": "chain",
    "workflow": "chain", "task": "chain", "embedding": "llm", "reranker": "retriever",
}


def _any(v: dict) -> Any:
    if not isinstance(v, dict):
        return v
    for k in ("stringValue", "boolValue", "doubleValue"):
        if k in v:
            return v[k]
    if "intValue" in v:
        return int(v["intValue"])
    if "arrayValue" in v:
        return [_any(x) for x in v["arrayValue"].get("values", [])]
    if "kvlistValue" in v:
        return {kv["key"]: _any(kv["value"]) for kv in v["kvlistValue"].get("values", [])}
    return None


def _attrs(items: list[dict] | None) -> dict[str, Any]:
    return {kv["key"]: _any(kv.get("value", {})) for kv in items or []}


def _ts(nanos: Any) -> datetime | None:
    n = int(nanos or 0)
    return EPOCH + timedelta(microseconds=n // 1000) if n else None


def _json_or_str(v: Any) -> Any:
    if isinstance(v, str) and v[:1] in "[{":
        try:
            return json.loads(v)
        except ValueError:
            return v
    return v


def _first(attrs: dict, *keys: str) -> Any:
    for k in keys:
        if attrs.get(k) not in (None, ""):
            return attrs[k]
    return None


def protobuf_to_dict(raw: bytes) -> dict:
    from google.protobuf.json_format import MessageToDict
    from opentelemetry.proto.collector.trace.v1.trace_service_pb2 import ExportTraceServiceRequest

    msg = ExportTraceServiceRequest()
    msg.ParseFromString(raw)
    data = MessageToDict(msg)
    for rs in data.get("resourceSpans", []):
        for ss in rs.get("scopeSpans", []):
            for sp in ss.get("spans", []):
                for k in ("traceId", "spanId", "parentSpanId"):
                    if sp.get(k):
                        sp[k] = base64.b64decode(sp[k]).hex()
    return data


def otlp_to_batch(data: dict) -> IngestBatch:
    spans: list[SpanIn] = []
    traces: dict[str, TraceIn] = {}
    for rs in data.get("resourceSpans", []):
        res = _attrs(rs.get("resource", {}).get("attributes"))
        for ss in rs.get("scopeSpans", []):
            for sp in ss.get("spans", []):
                a = _attrs(sp.get("attributes"))
                start = _ts(sp.get("startTimeUnixNano"))
                if start is None:
                    continue
                end = _ts(sp.get("endTimeUnixNano"))
                code = (sp.get("status") or {}).get("code")
                failed = code in (2, "STATUS_CODE_ERROR")
                err = (sp.get("status") or {}).get("message")
                for ev in sp.get("events", []) or []:
                    if ev.get("name") == "exception":
                        err = _attrs(ev.get("attributes")).get("exception.message", err)
                        failed = True

                raw_kind = str(_first(a, "agentscope.span.kind", "openinference.span.kind",
                                      "traceloop.span.kind", "gen_ai.operation.name") or "").lower()
                kind = _KIND_MAP.get(raw_kind)
                model = _first(a, "gen_ai.request.model", "gen_ai.response.model", "llm.model_name")
                if kind is None:
                    kind = "llm" if model else "custom"
                tool = _first(a, "gen_ai.tool.name", "tool.name")
                reserved = {
                    "gen_ai.request.model", "gen_ai.response.model", "gen_ai.tool.name",
                    "gen_ai.operation.name",
                }
                tid = sp["traceId"]
                spans.append(SpanIn(
                    span_id=sp["spanId"], trace_id=tid,
                    parent_span_id=sp.get("parentSpanId") or None,
                    name=(sp.get("name") or "span")[:255], kind=kind,
                    status="error" if failed else ("running" if end is None else "ok"),
                    start_time=start, end_time=end,
                    model=model, tool_name=tool,
                    input=_json_or_str(_first(a, "agentscope.input", "gen_ai.input.messages",
                                              "gen_ai.prompt", "input.value", "gen_ai.tool.call.arguments")),
                    output=_json_or_str(_first(a, "agentscope.output", "gen_ai.output.messages",
                                               "gen_ai.completion", "output.value", "gen_ai.tool.call.result")),
                    error=err if failed else None,
                    input_tokens=_first(a, "gen_ai.usage.input_tokens", "gen_ai.usage.prompt_tokens",
                                        "llm.token_count.prompt"),
                    output_tokens=_first(a, "gen_ai.usage.output_tokens",
                                         "gen_ai.usage.completion_tokens", "llm.token_count.completion"),
                    attributes={k: v for k, v in a.items() if k not in reserved}
                    | ({"service.name": res["service.name"]} if "service.name" in res else {}),
                ))
                meta = traces.setdefault(tid, TraceIn(trace_id=tid))
                meta.prompt_version = meta.prompt_version or _first(
                    a, "agentscope.prompt_version", "prompt.version")
                meta.environment = meta.environment or _first(
                    a, "agentscope.environment") or res.get("deployment.environment")
                meta.session_id = meta.session_id or _first(a, "session.id", "gen_ai.conversation.id")
                meta.user_ref = meta.user_ref or _first(a, "user.id", "enduser.id")
                if not sp.get("parentSpanId") and not meta.name:
                    meta.name = (sp.get("name") or "")[:255] or None
    return IngestBatch(traces=list(traces.values()), spans=spans)
