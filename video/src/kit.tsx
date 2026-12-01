// Shared motion vocabulary: palette, timing helpers, backgrounds, text reveals and shapes.
import React from "react";
import { AbsoluteFill, Easing, interpolate, random, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont } from "@remotion/google-fonts/PublicSans";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";

export const FONT = loadFont("normal", { weights: ["300", "400", "700", "800"], subsets: ["latin", "latin-ext"] }).fontFamily;
export const MONO = loadMono("normal", { weights: ["400", "700"], subsets: ["latin"] }).fontFamily;

/** AgentScope brand (forest green + lifted green + logo cream), widened for light and glow. */
export const C = {
  night: "#06130c",
  forest: "#183020",
  moss: "#24573a",
  accent: "#61b87e",
  mint: "#b4f2a6",
  cream: "#f1ecdd",
  sand: "#dcd4c0",
  paper: "#f6f6ee",
  leaf: "#dcf0dd",
  amber: "#ffc247",
  amberHot: "#fff0b8",
};

/** Seconds since the current Sequence started. */
export const useT = () => useCurrentFrame() / useVideoConfig().fps;

type Ease = (n: number) => number;
export const OUT: Ease = Easing.bezier(0.16, 1, 0.3, 1);
export const IN: Ease = Easing.bezier(0.7, 0, 0.84, 0);
export const INOUT: Ease = Easing.bezier(0.65, 0, 0.35, 1);
export const BACK: Ease = Easing.bezier(0.34, 1.56, 0.64, 1);

/** Progress 0..1 of `t` between a and b. */
export const p = (t: number, a: number, b: number, ease: Ease = OUT) =>
  interpolate(t, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Keyframed value: kf(t, [[0, 10], [1, 50]]). */
export const kf = (t: number, keys: [number, number][], ease: Ease = INOUT) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    const [t0, v0] = keys[i - 1];
    if (t <= t1) return lerp(v0, v1, p(t, t0, t1, ease));
  }
  return keys[keys.length - 1][1];
};

/** Absolutely positioned box centred on (x, y). */
export const At: React.FC<{ x: number; y: number; s?: number; r?: number; o?: number; children?: React.ReactNode; style?: React.CSSProperties }> = ({ x, y, s = 1, r = 0, o = 1, children, style }) => (
  <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) rotate(${r}deg) scale(${s})`, opacity: o, whiteSpace: "nowrap", ...style }}>{children}</div>
);

/** Soft out-of-focus donut, drawn with a gradient (cheap to render, no CSS blur). */
export const Ring: React.FC<{ x: number; y: number; r: number; color: string; o?: number; w?: number }> = ({ x, y, r, color, o = 1, w = 14 }) => (
  <div style={{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, opacity: o, borderRadius: "50%", background: `radial-gradient(closest-side, transparent ${68 - w * 2.4}%, ${color} 68%, transparent 100%)` }} />
);
export const Blob: React.FC<{ x: number; y: number; r: number; color: string; o?: number }> = ({ x, y, r, color, o = 1 }) => (
  <div style={{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, opacity: o, borderRadius: "50%", background: `radial-gradient(closest-side, ${color} 20%, transparent 100%)` }} />
);

export const Dark: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ background: `linear-gradient(180deg, ${C.night} 30%, #0d2d1c 75%, #1d5a3a 118%)`, overflow: "hidden", fontFamily: FONT, color: C.cream }}>{children}</AbsoluteFill>
);
export const Light: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ background: `linear-gradient(180deg, ${C.paper} 15%, ${C.leaf} 100%)`, overflow: "hidden", fontFamily: FONT, color: C.forest }}>{children}</AbsoluteFill>
);

/**
 * Letter-by-letter reveal with the reference's horizontal "smear": the leading letters
 * arrive stretched and doubled, then snap into place. `outAt` smears them away again.
 */
export const Smear: React.FC<{ text: string; at: number; dur?: number; outAt?: number; style?: React.CSSProperties }> = ({ text, at, dur = 0.5, outAt, style }) => {
  const t = useT();
  const chars = [...text];
  const step = dur / Math.max(chars.length, 1);
  return (
    <span style={{ whiteSpace: "pre", display: "inline-block", ...style }}>
      {chars.map((ch, i) => {
        const k = p(t, at + i * step, at + i * step + 0.24);
        const gone = outAt === undefined ? 0 : p(t, outAt + i * step * 0.5, outAt + i * step * 0.5 + 0.18, IN);
        const stretch = 1 + (1 - k) * 1.9 + gone * 2.4;
        const shift = (1 - k) * 26 - gone * 40;
        const smearing = (k > 0 && k < 0.9) || (gone > 0.05 && gone < 1);
        return (
          <span key={i} style={{ display: "inline-block", opacity: k === 0 ? 0 : 1 - gone, transform: `translateX(${shift}px) scaleX(${stretch})`, transformOrigin: "left center", textShadow: smearing ? "10px 0 0 currentColor, -9px 0 0 currentColor" : undefined }}>{ch}</span>
        );
      })}
    </span>
  );
};

/** The AgentScope mark (three timeline bars) in the role of the travelling spark. */
export const Mark: React.FC<{ size: number; tile?: string; a?: string; b?: string; glow?: string; spin?: number }> = ({ size, tile = C.forest, a = C.sand, b = C.accent, glow, spin = 0 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" style={{ display: "block", overflow: "visible", transform: `rotate(${Math.sin((spin * Math.PI) / 180) * 18}deg)`, filter: glow ? `drop-shadow(0 0 ${size * 0.12}px ${glow}) drop-shadow(0 0 ${size * 0.34}px ${glow})` : undefined }}>
    <rect width="32" height="32" rx="9" fill={tile} />
    <rect x="7" y="8.5" width="11" height="3.6" rx="1.8" fill={a} />
    <rect x="12" y="14.2" width="14" height="3.6" rx="1.8" fill={b} />
    <rect x="9" y="19.9" width="7" height="3.6" rx="1.8" fill={a} />
  </svg>
);
export const Spark: React.FC<{ size: number; spin?: number }> = ({ size, spin }) => (
  <Mark size={size} tile={C.amber} a={C.forest} b={C.amberHot} glow="#ff9d1f" spin={spin} />
);

/** Comet dash: a short glowing capsule pointing along its path. */
export const Dash: React.FC<{ x: number; y: number; len?: number; thick?: number; r?: number; color?: string; o?: number }> = ({ x, y, len = 46, thick = 15, r = 0, color = C.amberHot, o = 1 }) => (
  <At x={x} y={y} r={r} o={o}><div style={{ width: len, height: thick, borderRadius: thick, background: color, boxShadow: `0 0 18px ${color}` }} /></At>
);

export const Cursor: React.FC<{ x: number; y: number; r?: number; s?: number; color?: string }> = ({ x, y, r = 0, s = 1, color = C.mint }) => (
  <At x={x} y={y} r={r} s={s}>
    <svg width="70" height="70" viewBox="0 0 24 24" style={{ display: "block", filter: "drop-shadow(0 8px 12px rgba(0,0,0,.4))" }}><path d="M4 3 L21 11 L13 13 L10 21 Z" fill={color} stroke={color} strokeWidth="1.6" strokeLinejoin="round" /></svg>
  </At>
);

/** Design-tool selection frame with four handles around its children. */
export const Selection: React.FC<{ k: number; color?: string; children: React.ReactNode }> = ({ k, color = C.mint, children }) => (
  <span style={{ position: "relative", display: "inline-block", padding: "0 14px" }}>
    {children}
    <span style={{ position: "absolute", inset: "-4px 0", border: `2px solid ${color}`, opacity: k * 0.65, transform: `scale(${lerp(1.18, 1, k)})` }}>
      {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => <span key={`${i}${j}`} style={{ position: "absolute", width: 12, height: 12, background: color, left: i ? "calc(100% - 6px)" : -7, top: j ? "calc(100% - 6px)" : -7 }} />)}
    </span>
  </span>
);

/** Floating dust. */
export const Dust: React.FC<{ n?: number; seed: string; color?: string }> = ({ n = 8, seed, color = C.cream }) => {
  const t = useT();
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const x = random(`${seed}x${i}`) * 1920;
        const y = random(`${seed}y${i}`) * 1080 - t * (18 + random(`${seed}v${i}`) * 40);
        const d = 4 + random(`${seed}d${i}`) * 7;
        return <div key={i} style={{ position: "absolute", left: x + Math.sin(t * 2 + i) * 14, top: y, width: d, height: d, borderRadius: d, background: color, opacity: 0.55 }} />;
      })}
    </>
  );
};

/** Round token with a glyph (stands in for the reference's avatar bubbles). */
export const Token: React.FC<{ size: number; kind: "llm" | "tool" | "agent" }> = ({ size, kind }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" style={{ display: "block", overflow: "visible", filter: "drop-shadow(0 10px 14px rgba(6,19,12,.35))" }}>
    <circle cx="24" cy="24" r="24" fill={C.leaf} stroke={C.accent} strokeWidth="1.4" />
    <g fill="none" stroke={C.forest} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      {kind === "llm" && <path d="M13 15h22v14H22l-7 6v-6h-2z" />}
      {kind === "tool" && <path d="M31 13a8 8 0 0 0-9 11L13 33l3 3 9-9a8 8 0 0 0 11-9l-5 5-5-5z" />}
      {kind === "agent" && <path d="M14 17h11M20 24h15M16 31h8" strokeWidth="3.6" />}
    </g>
  </svg>
);
