// 0:00 to 0:10 — spark, orbits, question, "and if you could see it?"
import React from "react";
import { AbsoluteFill } from "remotion";
import { At, BACK, Blob, C, Cursor, Dark, Dash, Dust, IN, INOUT, Mark, Ring, Selection, Smear, Spark, kf, lerp, p, useT } from "./kit";

export const S1Spark: React.FC = () => {
  const t = useT();
  const slide = kf(t, [[0, 0], [0.45, -170], [0.8, -250], [2.1, -250]]);
  const drop = p(t, 0.95, 1.4, IN);
  const lit = p(t, 1.38, 1.65, BACK);
  const burst = p(t, 2.2, 2.45, IN);
  return (
    <Dark>
      <Ring x={kf(t, [[0, 80], [1.2, 760], [2.4, 760]])} y={kf(t, [[0, 640], [1.2, 1230], [2.4, 1300]])} r={620} color="rgba(97,184,126,.72)" />
      <Blob x={1600} y={kf(t, [[0, 330], [2.4, -140]])} r={640} color="rgba(36,120,76,.5)" />
      <Blob x={1500} y={1200} r={560} color="rgba(42,160,100,.45)" />
      <AbsoluteFill style={{ opacity: 1 - burst, transform: `scale(${1 - burst * 0.5})` }}>
        <At x={960 + slide} y={535} style={{ fontSize: 68 }}>
          <b style={{ color: C.mint }}>Todo agente</b>
          <Smear text=" começa com um" at={0.45} dur={0.4} />
        </At>
        <At x={1475} y={542} r={lerp(7, -3, lit)} s={lerp(0.9, 1, lit)} o={p(t, 0.8, 1)}>
          <div style={{ width: 340, height: 96, borderRadius: 60, display: "flex", alignItems: "center", gap: 22, padding: "0 14px 0 44px", justifyContent: "space-between", background: lit > 0.05 ? `linear-gradient(90deg, ${C.forest} 10%, ${C.accent} 70%, ${C.mint})` : "rgba(0,0,0,.28)", boxShadow: lit > 0.05 ? `0 0 ${60 * lit}px rgba(180,242,166,.6)` : "inset 0 3px 14px rgba(0,0,0,.4)", fontSize: 54, color: lit > 0.05 ? C.cream : C.moss }}>
            <span>Prompt</span>
            <Mark size={70} tile={lit > 0.05 ? C.cream : C.moss} a={C.forest} b={C.accent} spin={lit * 360} />
          </div>
        </At>
      </AbsoluteFill>
      {/* falling droplet that switches the pill on */}
      {t > 0.7 && drop < 1 && <At x={lerp(980, 1420, p(t, 1.15, 1.4, IN))} y={kf(t, [[0.7, 300], [1.05, 330], [1.4, 540]])} s={p(t, 0.75, 1.1, BACK)}><div style={{ width: 100, height: 100 + drop * 70, borderRadius: "50%", background: C.mint, boxShadow: `0 0 40px ${C.mint}` }} /></At>}
      {t > 1.5 && t < 2.3 && (<><Dash x={kf(t, [[1.5, 1640], [2.3, 1760]])} y={kf(t, [[1.5, 430], [2.3, 600]])} r={t * 150} /><Dash x={kf(t, [[1.5, 1560], [2.3, 1450]])} y={kf(t, [[1.5, 720], [2.3, 640]])} r={-t * 120} /></>)}
      {t > 0.5 && t < 2.35 && <Cursor x={kf(t, [[0.5, 1180], [1, 1650], [1.6, 1800], [2.35, 1470]])} y={kf(t, [[0.5, 960], [1, 700], [1.6, 830], [2.35, 760]])} r={kf(t, [[0.5, -50], [1, 10], [2.35, -10]])} />}
      {burst > 0 && <At x={lerp(1475, 960, burst)} y={540} s={lerp(0.2, 1, burst)}><div style={{ width: 340, height: 340, borderRadius: "50%", border: `46px solid ${C.cream}`, boxShadow: `0 0 70px ${C.mint}, inset 0 0 40px ${C.mint}`, display: "grid", placeItems: "center" }}><Mark size={110} spin={t * 300} /></div></At>}
    </Dark>
  );
};

const Orbit: React.FC<{ cx: number; cy: number; r: number; spin: number; k: number }> = ({ cx, cy, r, spin, k }) => (
  <svg style={{ position: "absolute", inset: 0 }} width={1920} height={1080}>
    <g transform={`translate(${cx} ${cy}) scale(${k}) rotate(${spin})`} fill="none">
      <circle r={r} stroke={C.accent} strokeOpacity={0.5} strokeWidth={2.5} />
      <circle r={r} stroke={C.mint} strokeWidth={6} strokeLinecap="round" pathLength={100} strokeDasharray="9 91" style={{ filter: `drop-shadow(0 0 10px ${C.mint})` }} />
      <circle cx={r} cy={0} r={8} fill={C.cream} />
    </g>
  </svg>
);

export const S2Orbits: React.FC = () => {
  const t = useT(); // 0..3
  const k = p(t, 0, 0.55);
  const leave = p(t, 2.45, 3, IN);
  const ang = kf(t, [[1.35, -100], [2.2, -88], [2.9, -52]]); // second word rides the lower circle
  return (
    <Dark>
      <Blob x={960} y={1250} r={900} color="rgba(60,190,115,.55)" />
      <Ring x={lerp(2500, 1620, p(t, 2.2, 3))} y={600} r={650} color="rgba(36,130,82,.75)" />
      <AbsoluteFill style={{ transform: `translateX(${-leave * 760}px)`, opacity: 1 - p(t, 2.7, 3) }}>
        <Orbit cx={960} cy={-290} r={880} spin={52 + t * 22} k={k} />
        <Orbit cx={960} cy={1480} r={830} spin={-128 - t * 16} k={k} />
        <Orbit cx={-300} cy={540} r={900} spin={-20 + t * 12} k={lerp(0.5, 1, k)} />
        <Orbit cx={2220} cy={540} r={900} spin={160 - t * 12} k={lerp(0.5, 1, k)} />
        {t < 1.35 && <At x={960} y={540} style={{ fontSize: 124 }}><Smear text="Chamada" at={0.25} dur={0.35} outAt={1.05} /></At>}
        {t >= 1.3 && <At x={960 + Math.cos((ang * Math.PI) / 180) * 760} y={1480 + Math.sin((ang * Math.PI) / 180) * 760} r={ang + 90} style={{ fontSize: 104, fontWeight: 800, color: C.mint }}><Smear text="Ferramenta" at={1.35} dur={0.4} /></At>}
        <At x={kf(t, [[0, 1100], [1.2, 1560], [3, 1700]])} y={kf(t, [[0, 120], [1.2, 230], [3, 200]])}><Mark size={66} tile={C.mint} a={C.forest} b={C.moss} glow={C.mint} spin={t * 160} /></At>
        {t > 1.15 && t < 2.2 && <At x={1090} y={kf(t, [[1.15, 200], [1.6, 470], [2.2, 420]])} s={p(t, 1.15, 1.5, BACK) * (1 - p(t, 1.9, 2.2))}><div style={{ width: 130, height: 130, borderRadius: "50%", background: C.cream, boxShadow: `0 0 60px ${C.mint}` }} /></At>}
        {t > 2.15 && <Dash x={kf(t, [[2.15, 1000], [3, 760]])} y={kf(t, [[2.15, 450], [3, 40]])} len={90} r={72} color={C.mint} />}
      </AbsoluteFill>
    </Dark>
  );
};

export const S3Question: React.FC = () => {
  const t = useT(); // 0..1.4
  const x = kf(t, [[0, 640], [1.4, 520]], INOUT);
  return (
    <Dark>
      <Ring x={lerp(1640, 1500, p(t, 0, 1.4))} y={620} r={700} color="rgba(36,130,82,.7)" />
      <Blob x={1100} y={1300} r={820} color="rgba(60,190,115,.55)" />
      <Orbit cx={1650} cy={610} r={560} spin={150 + t * 40} k={1} />
      <At x={x} y={lerp(580, 540, p(t, 0, 0.6))} s={lerp(1.08, 1, p(t, 0, 0.5))} o={1 - p(t, 1.2, 1.4)} style={{ fontSize: 168, fontWeight: 300 }}>
        <Smear text="Tra" at={0.05} dur={0.15} />
        <b style={{ color: C.mint, fontWeight: 800, display: "inline-block", transform: `rotate(${(1 - p(t, 0.3, 0.9, BACK)) * 180}deg)` }}>v</b>
        <Smear text="ou?" at={0.25} dur={0.2} />
      </At>
      <At x={kf(t, [[0, 560], [0.7, 120], [1.4, 150]])} y={kf(t, [[0, 760], [0.7, 640], [1.4, 520]])} s={p(t, 0.15, 0.55, BACK)}><Spark size={110} spin={t * 280} /></At>
      <Dust seed="q" n={5} />
    </Dark>
  );
};

export const S4WhatIf: React.FC = () => {
  const t = useT(); // 0..3.4
  const enter = p(t, 0, 0.6);
  const exit = p(t, 2.05, 2.5, IN);
  const side = lerp(430, 270, p(t, 2, 2.4));
  const rot = kf(t, [[0, 62], [0.7, -10], [1.4, 6], [2.1, 30], [2.7, 45]]);
  const sx = kf(t, [[0, 1250], [0.7, 1180], [1.9, 1200], [2.35, 260], [2.9, 90], [3.15, 250], [3.4, 760]]);
  const sy = kf(t, [[0, 260], [0.7, 440], [1.9, 560], [2.35, 900], [2.9, 760], [3.15, 560], [3.4, 540]]);
  const sSize = kf(t, [[0, 170], [2, 170], [2.35, 320], [3, 150], [3.4, 80]]);
  return (
    <Dark>
      <Ring x={200} y={kf(t, [[0, 620], [3.4, 120]])} r={640} color="rgba(30,105,66,.65)" />
      <Blob x={kf(t, [[0, 1460], [2, 1500], [3.4, 520]])} y={kf(t, [[0, 900], [2, 1100], [3.4, 1100]])} r={720} color="rgba(150,230,120,.62)" />
      <At x={1760} y={110} o={0.8 * (1 - exit)}><div style={{ width: 520, height: 520, borderRadius: "50%", background: "linear-gradient(200deg, rgba(40,120,80,.25), rgba(70,180,120,.65))", border: "2px solid rgba(180,242,166,.35)" }} /></At>
      <At x={lerp(1500, 1260, enter)} y={lerp(300, 470, enter)} r={rot} o={1 - p(t, 2.5, 2.9)}>
        <div style={{ width: side, height: side, borderRadius: side * 0.12, background: `linear-gradient(135deg, rgba(180,242,166,${0.03 * (1 - exit)}), rgba(180,242,166,${0.3 * (1 - exit)}))`, border: `${lerp(3, 7, p(t, 1.7, 2.1))}px solid ${t > 1.9 ? C.amber : C.mint}`, boxShadow: `0 0 50px ${t > 1.9 ? "rgba(255,170,40,.75)" : "rgba(180,242,166,.45)"}` }} />
      </At>
      <At x={560} y={875} o={1 - exit} style={{ fontSize: 66, fontWeight: 300 }}>
        <Smear text="E se você pudesse " at={0.15} dur={0.55} />
        <Selection k={p(t, 1.25, 1.55)}><b style={{ color: C.mint, fontSize: lerp(66, 88, p(t, 1, 1.35, BACK)) }}><Smear text="ver" at={0.85} dur={0.2} /></b></Selection>
        <Smear text="?" at={1.1} dur={0.05} />
      </At>
      <At x={sx} y={sy} o={p(t, 0, 0.2)} s={1}>
        <div style={{ transform: `scaleX(${1 + p(t, 3.1, 3.4) * 1.6}) scaleY(${1 - p(t, 3.1, 3.4) * 0.7})` }}><Spark size={sSize} spin={t * 170} /></div>
      </At>
      <Dust seed="w" n={6} />
    </Dark>
  );
};
