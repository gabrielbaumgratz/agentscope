"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { intlLocale, useT } from "@/lib/i18n";

export type Pt = { t: string; v: number | null };

function niceMax(max: number, integer: boolean): { top: number; step: number } {
  if (max <= 0) return { top: 4, step: 1 };
  const raw = max / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  let step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  if (integer) step = Math.max(1, Math.ceil(step)); // counts never get fractional ticks
  return { top: Math.ceil(max / step) * step, step };
}

/** One-series line chart: straight segments, 4-5 dashed gridlines, a scale, flat labels. */
export function LineChart({ points, format, axisFormat, height = 220, bucketSeconds, label, integer = false }: {
  points: Pt[]; format: (v: number) => string; axisFormat?: (v: number) => string; height?: number; bucketSeconds: number; label: string; integer?: boolean;
}) {
  const { t } = useT();
  const padL = 44, padR = 8, padT = 10, padB = 24;
  const [hover, setHover] = useState<number | null>(null);
  const [W, setW] = useState(720);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const vals = points.map((p) => p.v ?? 0);
  const { top, step } = useMemo(() => niceMax(Math.max(0, ...vals), integer), [vals, integer]);
  const n = points.length;
  const x = (i: number) => padL + (n <= 1 ? (W - padL - padR) / 2 : (i * (W - padL - padR)) / (n - 1));
  const y = (v: number) => padT + (1 - v / top) * (height - padT - padB);
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const labelStep = Math.max(1, Math.ceil(n / 6));
  const daily = bucketSeconds >= 86400;
  const fmtX = (iso: string) => {
    const d = new Date(iso);
    return daily ? d.toLocaleDateString(intlLocale(), { month: "short", day: "numeric" }) : d.toLocaleTimeString(intlLocale(), { hour: "2-digit", minute: "2-digit", hour12: false });
  };
  // line broken at gaps (null = no data in bucket)
  const segs: string[] = [];
  let cur = "";
  points.forEach((p, i) => {
    if (p.v == null) { if (cur) segs.push(cur); cur = ""; return; }
    cur += `${cur ? "L" : "M"}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`;
  });
  if (cur) segs.push(cur);

  const onMove = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.max(0, Math.min(n - 1, Math.round(((px - padL) / (W - padL - padR)) * (n - 1)))));
  };
  const hp = hover != null ? points[hover] : null;

  return (
    <div className="chart" ref={ref} onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img"
      aria-label={t("chart.aria", { label, n: points.length, peak: format(Math.max(0, ...vals)) })}>
      <svg viewBox={`0 0 ${W} ${height}`} width={W} height={height}>
        {ticks.map((t) => (
          <g key={t}>
            <line className={t === 0 ? "" : "grid-line"} x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} style={t === 0 ? { stroke: "var(--control)" } : undefined} />
            <text className="tick" x={padL - 8} y={y(t) + 4} textAnchor="end">{(axisFormat ?? format)(t)}</text>
          </g>
        ))}
        {points.map((p, i) => i % labelStep === 0 && (
          <text key={p.t} className="tick" x={x(i)} y={height - 6} textAnchor={i === 0 ? "start" : "middle"}>{fmtX(p.t)}</text>
        ))}
        {segs.map((d, i) => <path key={i} d={d} fill="none" style={{ stroke: "var(--accent)" }} strokeWidth={1.75} strokeLinejoin="round" />)}
        {hp && hp.v != null && (
          <>
            <line x1={x(hover!)} x2={x(hover!)} y1={padT} y2={height - padB} style={{ stroke: "var(--muted)" }} strokeWidth={1} />
            <circle cx={x(hover!)} cy={y(hp.v)} r={3.5} style={{ fill: "var(--accent)" }} />
          </>
        )}
      </svg>
      {hp && (
        <div className="tooltip" style={{ left: `${(x(hover!) / W) * 100}%`, top: hp.v != null ? (y(hp.v) / height) * 100 + "%" : "50%" }}>
          {fmtX(hp.t)} · {hp.v == null ? "–" : format(hp.v)}
        </div>
      )}
    </div>
  );
}
