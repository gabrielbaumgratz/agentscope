// 0:36 to the end — the closing statements and the call to action.
import React from "react";
import { AbsoluteFill } from "remotion";
import { At, BACK, Blob, C, Dark, IN, INOUT, Light, Mark, Ring, Smear, Token, kf, lerp, p, useT } from "./kit";

export const S15Crafted: React.FC = () => {
  const t = useT(); // 0..2.5
  const leave = p(t, 2.1, 2.5, IN);
  const gx = kf(t, [[0, 1240], [0.7, 1400], [1.2, 1530], [2.5, 1560]]);
  const gy = kf(t, [[0, 220], [0.7, 660], [1.2, 600], [2.5, 560]]);
  return (
    <Dark>
      <Ring x={lerp(240, 420, p(t, 0, 2.5))} y={760} r={760} color="rgba(40,140,90,.75)" />
      <div style={{ position: "absolute", left: 230, top: 465, fontSize: 96, lineHeight: 1.35, fontWeight: 300, transform: `translateX(${-leave * 500}px)`, opacity: 1 - leave }}>
        <div><Smear text="Tudo " at={0.05} dur={0.2} /><b><Smear text="feito " at={0.35} dur={0.25} /></b><Smear text="para seu agente" at={0.7} dur={0.45} /></div>
        <div style={{ paddingLeft: 90 }}><b style={{ color: C.mint }}><Smear text="ir mais longe" at={1.25} dur={0.45} /></b></div>
      </div>
      <At x={gx} y={gy - 70}><Mark size={120} tile={C.mint} a={C.forest} b={C.moss} glow={C.mint} spin={t * 110} /></At>
      <At x={gx - 100} y={gy + 20} r={Math.sin(t * 4) * 10}><Token size={110} kind="llm" /></At>
      <At x={gx - 10} y={gy + 110} r={-Math.sin(t * 3) * 10}><Token size={120} kind="tool" /></At>
      {leave > 0 && <At x={lerp(2150, 1500, leave)} y={1000}><div style={{ width: 460, height: 460, borderRadius: "48%", background: C.cream }} /></At>}
    </Dark>
  );
};

/** Large outlined petals made of the mark's own bar shape. */
const Petals: React.FC<{ x: number; y: number; r: number; spin: number }> = ({ x, y, r, spin }) => (
  <svg style={{ position: "absolute", inset: 0 }} width={1920} height={1080}>
    <g transform={`translate(${x} ${y}) rotate(${spin})`} fill="none" stroke={C.accent} strokeOpacity={0.55} strokeWidth={2.5}>
      {[0, 60, 120, 180, 240, 300].map((a) => <rect key={a} x={r * 0.28} y={-r * 0.17} width={r} height={r * 0.34} rx={r * 0.17} transform={`rotate(${a})`} />)}
    </g>
  </svg>
);

export const S16Because: React.FC = () => {
  const t = useT(); // 0..3.5
  const leave = p(t, 3.25, 3.5, IN);
  const lines: [string, number][] = [["Porque um", 0.25], ["bom agente", 0.75], ["não é só", 1.35], ["a resposta", 1.75]];
  return (
    <Dark>
      <Ring x={lerp(1250, 1500, p(t, 0, 3.5))} y={80} r={660} color="rgba(40,140,90,.65)" />
      <Blob x={900} y={1350} r={760} color="rgba(40,130,85,.6)" />
      <Petals x={lerp(1750, 1520, p(t, 0, 3.5))} y={820} r={420} spin={t * 14} />
      <div style={{ position: "absolute", left: 210, top: lerp(120, 70, p(t, 0, 3)), fontSize: 140, lineHeight: 1.3, fontWeight: 300, color: C.amberHot }}>
        {lines.map(([text, at]) => <div key={text}><Smear text={text} at={at} dur={0.35} /></div>)}
        <div style={{ fontWeight: 800, color: C.mint, fontSize: 154, transform: `rotate(${(1 - p(t, 2.2, 2.9, BACK)) * -3}deg)` }}><Smear text="que ele dá" at={2.25} dur={0.45} /></div>
      </div>
      <At x={kf(t, [[0, 700], [1, 940], [1.8, 880], [2.5, 1050], [3.5, 760]])} y={kf(t, [[0, 200], [1, 470], [1.8, 620], [2.5, 880], [3.5, 960]])}><div style={{ width: 28, height: 28, borderRadius: 20, background: C.cream, boxShadow: `0 0 24px ${C.cream}` }} /></At>
      {leave > 0 && <AbsoluteFill style={{ background: C.paper, opacity: leave }} />}
    </Dark>
  );
};

export const S17Works: React.FC = () => {
  const t = useT(); // 0..2.0
  const leave = p(t, 1.7, 2, IN);
  return (
    <Light>
      <Blob x={lerp(60, 700, p(t, 0, 2))} y={lerp(500, 1150, p(t, 0, 1.4))} r={620} color="rgba(250,238,190,.95)" />
      <Blob x={lerp(1850, 700, p(t, 0, 1.7))} y={lerp(500, -80, p(t, 0, 1.4))} r={640} color="rgba(168,222,170,.8)" />
      <At x={960} y={540} o={p(t, 0.3, 0.5) * (1 - leave)} style={{ fontSize: 110, fontWeight: 300, display: "flex", alignItems: "center" }}>
        <span style={{ marginRight: 24, display: "inline-block" }}><Mark size={84} spin={(1 - p(t, 0.3, 1.2)) * -360} /></span>
        <Smear text="É como ele " at={0.35} dur={0.45} />
        <span style={{ display: "inline-block", padding: "0 20px", background: `linear-gradient(90deg, ${C.moss} ${p(t, 0.9, 1.5) * 40}%, ${C.forest})`, color: C.mint, fontWeight: 800, clipPath: `inset(0 ${100 - p(t, 0.8, 1.2) * 100}% 0 0)`, textShadow: "0 0 18px rgba(180,242,166,.5)" }}>pensa</span>
      </At>
      {t < 0.45 && <At x={960} y={lerp(900, 540, p(t, 0, 0.45))}><Mark size={80} spin={t * 400} /></At>}
    </Light>
  );
};

export const S18Ready: React.FC = () => {
  const t = useT(); // 0..3.5
  const settle = p(t, 1.4, 2, INOUT);
  return (
    <Light>
      <svg width={1920} height={1080} style={{ position: "absolute" }}>
        {t < 1.1 && <path d="M 640 520 Q 880 300 1160 470" fill="none" stroke={C.moss} strokeWidth={11} strokeLinecap="round" pathLength={1} strokeDasharray="0.18 2" strokeDashoffset={-p(t, 0, 1.1, INOUT)} />}
      </svg>
      <At x={960} y={lerp(540, 500, settle)} style={{ fontSize: 116, fontWeight: 300, display: "flex", alignItems: "center", color: C.forest }}>
        <span style={{ marginRight: 34, display: "inline-block", transform: `translateX(${(1 - p(t, 0, 0.55)) * -560}px)` }}><Mark size={96} spin={(1 - p(t, 0, 1.3)) * -540} /></span>
        <Smear text="Pronto para observar" at={0.45} dur={0.55} />
        <span style={{ display: "inline-block", marginLeft: lerp(40, 0, p(t, 1.1, 1.4, BACK)), opacity: p(t, 1, 1.15) }}>?</span>
      </At>
      <At x={960} y={lerp(740, 690, settle)} o={settle} style={{ textAlign: "center" }}>
        <div style={{ fontSize: 66, fontWeight: 800 }}>AgentScope</div>
        <div style={{ fontSize: 40, marginTop: 10, color: C.moss }}>feito por Gabriel · gabrielbaumgratz.com.br</div>
      </At>
    </Light>
  );
};
