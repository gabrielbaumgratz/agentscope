// 0:10 to 0:24 — product behind a dot grid, the light chapter and the ribbons.
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { At, BACK, Blob, C, Dash, IN, INOUT, Light, Mark, Smear, Spark, Token, FONT, kf, lerp, p, useT } from "./kit";

/** Opens from a thin lens at the centre line to the full frame (the reference's wipe). */
const lens = (k: number) => {
  const w = lerp(0, 135, p(k, 0, 0.55, INOUT));
  const h = lerp(0.2, 80, p(k, 0.25, 1, INOUT));
  return `polygon(0% ${50 - h}%, ${w * 0.45}% ${50 - h * 0.62}%, ${w}% 50%, ${w * 0.45}% ${50 + h * 0.62}%, 0% ${50 + h}%)`;
};

export const S5Product: React.FC = () => {
  const t = useT(); // 0..4.0
  const k = p(t, 0, 0.75, (n) => n);
  return (
    <AbsoluteFill style={{ clipPath: k < 1 ? lens(k) : undefined, fontFamily: FONT }}>
      <AbsoluteFill style={{ background: "#101010", overflow: "hidden" }}>
        <Img src={staticFile("trace-dark.png")} style={{ width: 1920, height: 1200, objectFit: "cover", filter: "blur(5px) brightness(2) contrast(1.05) saturate(1.5)", transformOrigin: "35% 62%", transform: `scale(${lerp(1.62, 1.38, p(t, 0, 4))}) translateY(${lerp(20, -40, p(t, 0, 4))}px)` }} />
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at 40% 45%, rgba(6,19,12,.12), rgba(6,19,12,.66))" }} />
      </AbsoluteFill>
      <svg width={1920} height={1080} style={{ position: "absolute" }}>
        {Array.from({ length: 16 }, (_, i) => Array.from({ length: 8 }, (_, j) => {
          const d = p(t, 0.5 + i * 0.035 + (7 - j) * 0.02, 0.75 + i * 0.035 + (7 - j) * 0.02);
          return <circle key={`${i}-${j}`} cx={430 + i * 72} cy={lerp(120, 300 + j * 72, d)} r={5 * d} fill={i > 9 ? C.mint : C.accent} opacity={0.8} />;
        }))}
      </svg>
      <div style={{ position: "absolute", left: 480, top: 320, fontSize: 108, lineHeight: 1.36, color: C.mint, textShadow: "0 4px 30px rgba(0,0,0,.6)" }}>
        <div style={{ fontWeight: 300 }}><Smear text="Transformando" at={1.55} dur={0.35} /></div>
        <div>
          <span style={{ display: "inline-block", padding: "0 18px", margin: "0 -18px", background: `linear-gradient(90deg, ${C.forest} 30%, ${C.accent})`, clipPath: `inset(0 ${100 - p(t, 1.9, 2.25) * 100}% 0 0)`, color: C.cream, fontWeight: 800, textShadow: "none" }}>logs</span>
        </div>
        <div style={{ fontWeight: 300 }}><Smear text="em " at={2.65} dur={0.12} /><b><Smear text="respostas" at={2.8} dur={0.45} /></b></div>
      </div>
      <At x={kf(t, [[0.3, 1750], [1, 1280], [1.6, 1180], [2.2, 520], [3, 1500], [3.55, 1720], [4, 1500]])} y={kf(t, [[0.3, 190], [1, 950], [1.6, 800], [2.2, 760], [3, 640], [3.55, 840], [4, 540]])} o={p(t, 0.3, 0.45)}><Spark size={kf(t, [[0, 100], [3.55, 150], [4, 60]])} spin={t * 200} /></At>
    </AbsoluteFill>
  );
};

export const S6Circle: React.FC = () => {
  const t = useT(); // 0..1.6
  const r = lerp(360, 560, p(t, 0, 1.2));
  return (
    <Light>
      <At x={lerp(450, 80, p(t, 0, 1.4))} y={540}><div style={{ width: r * 2, height: r * 2, borderRadius: "50%", background: "radial-gradient(closest-side, rgba(168,222,170,.55) 55%, rgba(150,214,155,.75))", border: `2px solid ${C.moss}55` }} /></At>
      <At x={kf(t, [[0, 960], [0.5, 1800], [1, 1640], [1.6, 840]])} y={kf(t, [[0, 540], [0.5, 470], [1, 540], [1.6, 540]])}><Mark size={90} spin={t * 260} /></At>
      {t > 1 && <At x={kf(t, [[1, 1960], [1.6, 1620]])} y={900} s={1 - p(t, 1.35, 1.6)}><Mark size={190} spin={-t * 90} /></At>}
      {t > 1.25 && <At x={1200} y={540} o={p(t, 1.25, 1.6) * 0.35} style={{ fontSize: 170, fontWeight: 800, color: C.moss }}>TRACES</At>}
    </Light>
  );
};

export const S7Stack: React.FC = () => {
  const t = useT(); // 0..1.8
  const x = kf(t, [[0, 1330], [0.5, 1290], [0.9, 960], [1.2, 1010], [1.8, 1260]]);
  return (
    <Light>
      <At x={lerp(150, -500, p(t, 0.2, 1))} y={590}><div style={{ width: 900, height: 900, borderRadius: "50%", background: "#c3e6c2" }} /></At>
      {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => {
        const spread = p(t, 0, 0.45);
        return <At key={i} x={x} y={540 + i * 150 * spread + (i ? Math.sign(i) * 30 : 0)} o={i === 0 ? 1 : (0.2 - Math.abs(i) * 0.03) * (1 - p(t, 1.35, 1.8))} style={{ fontSize: 176, fontWeight: 800, letterSpacing: -4, color: i === 0 ? C.accent : C.moss }}>TRACES</At>;
      })}
      <Dash x={kf(t, [[0.4, 1500], [1.8, 560]])} y={kf(t, [[0.4, 300], [0.9, 520], [1.8, 200]])} len={40} thick={18} r={t * 200} color={C.forest} />
      <Dash x={kf(t, [[0.5, 1100], [1.8, 800]])} y={kf(t, [[0.5, 800], [1.8, 200]])} len={90} thick={14} r={100} color="#a8dcaa" />
    </Light>
  );
};

/** Gradient ribbon drawn along a path; optional caption running on it. */
const Ribbon: React.FC<{ id: string; d: string; from: number; to: number; w?: number; text?: string; textAt?: number; textK?: number }> = ({ id, d, from, to, w = 66, text, textAt = 0, textK = 1 }) => (
  <g>
    <linearGradient id={`g${id}`} gradientUnits="userSpaceOnUse" x1="300" y1="0" x2="1500" y2="1000">
      <stop offset="0" stopColor="#0f3a27" />
      <stop offset="0.5" stopColor={C.moss} />
      <stop offset="1" stopColor={C.mint} />
    </linearGradient>
    <path id={id} d={d} fill="none" stroke={`url(#g${id})`} strokeWidth={w} pathLength={1} strokeDasharray={`${Math.max(to - from, 0)} 2`} strokeDashoffset={-from} style={{ filter: "drop-shadow(0 18px 18px rgba(10,40,25,.28))" }} />
    {text && (
      <text fontFamily={FONT} fontSize={w * 0.5} fill={C.paper} dy={w * 0.17}>
        <textPath href={`#${id}`} startOffset={`${textAt}%`}>{text.slice(0, Math.round(text.length * textK))}</textPath>
      </text>
    )}
  </g>
);

export const S8Clarity: React.FC = () => {
  const t = useT(); // 0..2.5
  const spin = t * 55;
  const arc = (a0: number, a1: number, r: number) => {
    const pt = (a: number) => `${1060 + r * Math.cos((a * Math.PI) / 180)} ${520 + r * Math.sin((a * Math.PI) / 180)}`;
    return `M ${pt(a0)} A ${r} ${r} 0 0 1 ${pt(a1)}`;
  };
  const leave = p(t, 1.5, 2.1, INOUT);
  return (
    <Light>
      <Blob x={1850} y={80} r={520} color="rgba(250,238,190,.9)" />
      <Blob x={0} y={1080} r={520} color="rgba(168,222,170,.75)" />
      {["CLAREZA", "CLAREZA", "CLAREZA"].map((w, i) => (
        <At key={i} x={[640, 1480, 560][i] + (i % 2 ? -1 : 1) * t * 110} y={180 + i * 360} o={0.09 * (1 - leave)} style={{ fontSize: 330, fontWeight: 800, color: C.moss }}>{w}</At>
      ))}
      <svg width={1920} height={1080} style={{ position: "absolute", transform: `translate(${-leave * 1500}px, ${leave * 260}px)` }}>
        <Ribbon id="a1" d={arc(100 + spin, 175 + spin, 400)} from={0} to={p(t, 0, 0.5)} w={74} />
        <Ribbon id="a2" d={arc(235 + spin, 320 + spin, 400)} from={0} to={p(t, 0.15, 0.65)} w={74} />
        <Ribbon id="a3" d={arc(355 + spin, 425 + spin, 400)} from={0} to={p(t, 0.3, 0.8)} w={74} />
      </svg>
      <At x={1380} y={kf(t, [[0.5, 800], [1.6, 740]])} r={-28} o={1 - leave} style={{ fontSize: 76, fontWeight: 800, color: C.moss }}><Smear text="clareza" at={0.6} dur={0.35} /></At>
      <svg width={1920} height={1080} style={{ position: "absolute" }}>
        <Ribbon id="wave" d="M -80 940 C 380 990, 520 900, 720 720 S 1080 640, 1100 860 S 1120 1160, 1180 1200" from={p(t, 2.2, 2.5, IN)} to={p(t, 1.55, 2.35)} w={80} />
      </svg>
      <At x={kf(t, [[0, 520], [0.6, 560], [1.3, 1150], [1.9, 640], [2.5, 1500]])} y={kf(t, [[0, 640], [0.6, 580], [1.3, 120], [1.9, 400], [2.5, 640]])}><Mark size={100} spin={t * 220} /></At>
      <At x={kf(t, [[0.2, 1000], [1.2, 900], [2.5, 1700]])} y={kf(t, [[0.2, 150], [1.2, 760], [2.5, 330]])} r={t * 60}><Token size={104} kind="llm" /></At>
    </Light>
  );
};

export const S9Framed: React.FC = () => {
  const t = useT(); // 0..4.25
  const k = p(t, 0, 0.6);
  const zoom = lerp(1, 1.06, p(t, 0.4, 4.25, INOUT));
  const close = p(t, 3.9, 4.25, IN);
  return (
    <Light>
      <Blob x={0} y={140} r={560} color="rgba(168,222,170,.7)" />
      <Blob x={1500} y={1150} r={700} color="rgba(250,238,190,.9)" />
      <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
        <At x={960} y={lerp(760, 575, k)} o={k}>
          <div style={{ width: 1152, height: 616, overflow: "hidden", borderRadius: 14, boxShadow: "0 40px 90px rgba(10,40,25,.3)", background: "#1c1c1c" }}>
            <Img src={staticFile("overview-dark.png")} style={{ width: 1152, display: "block", filter: "brightness(1.18)", transform: `translateY(${lerp(0, -80, p(t, 1, 4))}px)` }} />
          </div>
        </At>
        <svg width={1920} height={1080} style={{ position: "absolute" }}>
          <Ribbon id="r1" d="M 372 -60 C 380 320, 520 500, 900 590 S 1160 660, 1260 560 C 1400 420, 1370 160, 1170 150 C 960 145, 830 330, 880 540 C 930 760, 1200 900, 1640 905" from={0} to={p(t, 0, 1.5, INOUT)} />
          <Ribbon id="t1" d="M 372 -60 C 380 320, 520 500, 900 590 S 1180 650, 1260 560" from={0} to={0} text="Sem adivinhar — Sem log solto" textAt={24} textK={p(t, 0.6, 1.8, (n) => n)} />
          <Ribbon id="t2" d="M 870 500 C 920 750, 1200 900, 1640 905" from={0} to={0} text="Só a linha do tempo, clara" textAt={30} textK={p(t, 2.1, 3.2, (n) => n)} />
        </svg>
        <At x={kf(t, [[0, 1500], [0.8, 1120], [1.6, 1500], [4.25, 1570]])} y={kf(t, [[0, 40], [0.8, 190], [1.6, 780], [4.25, 760]])} r={Math.sin(t * 3) * 10}><Token size={112} kind="tool" /></At>
        <At x={kf(t, [[0.8, -80], [1.5, 160], [2.4, 760], [3, 1620], [4.25, 1650]])} y={kf(t, [[0.8, 540], [1.5, 560], [2.4, 760], [3, 330], [4.25, 900]])} r={-Math.sin(t * 2) * 12}><Token size={128} kind="llm" /></At>
        <At x={1680} y={800} s={p(t, 0.2, 0.6, BACK)}><Mark size={84} spin={t * 120} /></At>
        {t > 1.9 && t < 2.5 && <Dash x={kf(t, [[1.9, 720], [2.5, 1180]])} y={kf(t, [[1.9, 940], [2.5, 780]])} len={130} thick={90} r={-30} color={C.leaf} />}
      </AbsoluteFill>
      {close > 0 && <At x={960} y={540} r={close * 40} s={close}><div style={{ width: 2400, height: 2400, background: C.night }} /></At>}
    </Light>
  );
};
