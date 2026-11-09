export type Project = { id: number; name: string; role: string | null; created_at: string };
export type Status = "running" | "ok" | "error";
export type Severity = "critical" | "high" | "medium" | "low";

export type TraceSummary = {
  trace_id: string; name: string; status: Status; environment: string | null; prompt_version: string | null;
  model: string | null; tags: string[]; started_at: string; duration_ms: number | null;
  input_tokens: number; output_tokens: number; cost_usd: number; span_count: number; llm_calls: number;
  tool_calls: number; error_count: number; issue_count: number;
};
export type Span = {
  span_id: string; parent_span_id: string | null; name: string; kind: string; status: string;
  started_at: string; ended_at: string | null; duration_ms: number | null; model: string | null;
  tool_name: string | null; input: unknown; output: unknown; error: string | null;
  input_tokens: number; output_tokens: number; cost_usd: number; attributes: Record<string, unknown>;
};
export type Issue = {
  id: number; trace_pk: number; type: string; severity: Severity; message: string; span_ids: string[];
  details: Record<string, unknown>; status: string; created_at: string; trace_id: string | null; trace_name: string | null;
};
export type EvalResult = {
  id: number; rule_id: number | null; rule_name: string | null; source: string; passed: boolean; score: number; detail: string;
};
export type TraceDetail = TraceSummary & {
  session_id: string | null; user_ref: string | null; meta: Record<string, unknown>; input: unknown; output: unknown;
  ended_at: string | null; spans: Span[]; issues: Issue[]; evals: EvalResult[];
};
export type TracePage = { items: TraceSummary[]; total: number; limit: number; offset: number };

export type Stats = {
  traces: number; errors: number; error_rate: number; success_rate: number; latency_p50: number | null;
  latency_p95: number | null; latency_p99: number | null; input_tokens: number; output_tokens: number;
  cost_usd: number; avg_cost_usd: number; traces_with_issues: number; eval_pass_rate?: number | null; open_issues?: number;
};
export type SeriesPoint = {
  t: string; traces: number; errors: number; cost_usd: number; tokens: number; latency_p50: number | null; latency_p95: number | null;
};
export type Metrics = {
  since: string; until: string; bucket_seconds: number; summary: Stats; previous: Stats; series: SeriesPoint[];
  models: { model: string; calls: number; input_tokens: number; output_tokens: number; cost_usd: number; avg_latency_ms: number | null; error_rate: number }[];
  tools: { tool: string; calls: number; avg_latency_ms: number | null; error_rate: number }[];
};
export type CompareGroup = {
  key: string; traces: number; success_rate: number; error_rate: number; latency_p50: number | null; latency_p95: number | null;
  avg_cost_usd: number; total_cost_usd: number; avg_tokens: number; avg_llm_calls: number; avg_tool_calls: number;
  issue_rate: number; eval_pass_rate: number | null;
};
export type DiffMetric = { a: number | null; b: number | null; delta: number | null; delta_pct: number | null; better: boolean | null };
export type Compare = {
  group_by: string; groups: CompareGroup[];
  diff: { a: string; b: string; metrics: Record<string, DiffMetric> } | null;
};
export type EvalRule = { id: number; name: string; kind: string; config: Record<string, unknown>; enabled: boolean };
export type EvalSummary = { rule_id: number; name: string; kind: string; runs: number; passed: number; pass_rate: number | null; avg_score: number | null };
export type ApiKey = { id: number; name: string; prefix: string; scopes: string[]; created_at: string; last_used_at: string | null; revoked_at: string | null };
export type Member = { user_id: number; email: string; name: string; role: string };
export type Price = { model: string; input_per_mtok: number; output_per_mtok: number };
export type PricesOut = { prices: Price[]; unpriced: { model: string; calls: number; tokens: number }[] };
export type Replay = {
  span_id: string; original_output: unknown; new_output: unknown; model: string; latency_ms: number;
  input_tokens: number; output_tokens: number; cost_usd: number; changed: boolean; saved_trace_id: string | null;
};
