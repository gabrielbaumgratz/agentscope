import type { Issue } from "./types";
import type { Key } from "./i18n";
import { fmtCost, fmtInt, fmtMs } from "./format";

type T = (key: Key, vars?: Record<string, string | number>) => string;

export const issueLabel = (t: T, type: string) => t(`issue.${type}` as Key);

/** Builds the human sentence for an issue in the UI language from its structured details.
 *  Falls back to the server's English message for types/fields it does not know. */
export function issueMessage(t: T, i: Issue): string {
  const d = i.details as Record<string, unknown>;
  const s = (k: string) => String(d[k] ?? "");
  const n = (k: string) => Number(d[k] ?? 0);
  switch (i.type) {
    case "tool_loop": return t("issue.msg.tool_loop", { tool: s("tool"), count: n("count") });
    case "tool_cycle": return t("issue.msg.tool_cycle", { seq: ((d.sequence as string[]) ?? []).join(" → "), reps: n("repetitions") });
    case "repeated_failure": return t("issue.msg.repeated_failure", { step: s("step"), count: n("count"), error: d.error ? `: ${s("error")}` : "" });
    case "tool_error": return t("issue.msg.tool_error", { step: s("step"), error: d.error ? `: ${s("error")}` : "" });
    case "agent_failure": return t("issue.msg.agent_failure", { error: String(d.error ?? "").split("\n")[0].slice(0, 200) || "?" });
    case "excessive_steps": return t("issue.msg.excessive_steps", { n: n("llm_calls") });
    case "empty_output": return t("issue.msg.empty_output");
    case "latency_anomaly": return t("issue.msg.latency_anomaly", { value: fmtMs(n("value")), z: n("z").toFixed(1), mean: fmtMs(n("mean")) });
    case "token_anomaly": return t("issue.msg.token_anomaly", { value: fmtInt(n("value")), z: n("z").toFixed(1), mean: fmtInt(n("mean")) });
    case "cost_anomaly": return t("issue.msg.cost_anomaly", { value: fmtCost(n("value")), z: n("z").toFixed(1), mean: fmtCost(n("mean")) });
    default: return i.message;
  }
}
