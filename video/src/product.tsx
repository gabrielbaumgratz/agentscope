// 0:24 to 0:36 — the dashboard assembling, the alert card and the "clear actions" grid.
// The numbers in these mock panels are illustrative, in the same shape as the seed sample data.
import React from "react";
import { AbsoluteFill } from "remotion";
import { At, BACK, Blob, C, Dark, Dash, IN, INOUT, MONO, Mark, Ring, Selection, Smear, Token, kf, lerp, p, useT } from "./kit";

const GLASS: React.CSSProperties = { background: "linear-gradient(145deg, rgba(97,184,126,.2), rgba(36,87,58,.38))", border: "1px solid rgba(180,242,166,.22)", borderRadius: 18, boxShadow: "0 24px 50px rgba(0,0,0,.35)", overflow: "hidden" };

/** A panel that flies in from (dx, dy) at time `at`. */
const Panel: React.FC<{ x: number; y: number; w: number; h: number; at: number; dx?: number; dy?: number; title: string; children?: React.ReactNode }> = ({ x, y, w, h, at, dx = 0, dy = 0, title, children }) => {
  const t = useT();
  const k = p(t, at, at + 0.75);
  return (
    <div style={{ position: "absolute", left: x + dx * (1 - k), top: y + dy * (1 - k), width: w, height: h, opacity: p(t, at, at + 0.3), ...GLASS, padding: 22, boxSizing: "border-box" }}>
      <div style={{ fontSize: 19, color: "rgba(241,236,221,.65)", marginBottom: 14 }}>{title}</div>
      {children}
    </div>
  );
};

const Chart: React.FC<{ k: number }> = ({ k }) => {
  const pts = [70, 62, 78, 55, 66, 40, 58, 52, 14, 44, 60, 50, 72];
  const d = pts.map((v, i) => `${i ? "L" : "M"} ${i * 40} ${v * 2.2}`).join(" ");
  return (
    <svg width={480} height={190} viewBox="0 0 480 190" style={{ overflow: "visible" }}>
      {[0, 1, 2, 3].map((i) => <line key={i} x1={0} x2={480} y1={20 + i * 50} y2={20 + i * 50} stroke="rgba(241,236,221,.14)" />)}
      <path d={`${d} L 480 190 L 0 190 Z`} fill={C.accent} opacity={0.22 * k} />
      <path d={d} fill="none" stroke={C.mint} strokeWidth={4} pathLength={1} strokeDasharray={`${k} 2`} />
      <g opacity={k > 0.75 ? 1 : 0}><rect x={278} y={-14} width={92} height={34} rx={7} fill={C.amber} /><text x={324} y={9} textAnchor="middle" fontSize={18} fontWeight={700} fill={C.night}>loop</text></g>
    </svg>
  );
};

export const S10Dashboard: React.FC = () => {
  const t = useT(); // 0..3.6
  const sq = p(t, 0, 0.45);
  const tilt = Math.sin(p(t, 1.9, 3.1, INOUT) * Math.PI);
  const leave = p(t, 3.15, 3.6, IN);
  const rows: [string, number, number, boolean][] = [["claude.chat", 0, 70, false], ["search_orders", 72, 20, true], ["claude.chat", 96, 110, false], ["search_orders", 210, 20, true], ["claude.chat", 234, 90, false], ["search_orders", 328, 20, true]];
  return (
    <Dark>
      <Ring x={1560} y={180} r={760} color="rgba(40,140,90,.75)" />
      <Blob x={500} y={1300} r={800} color="rgba(40,120,80,.55)" />
      {t < 0.7 && <At x={960} y={lerp(540, 760, p(t, 0.45, 0.7))} r={sq * 190}><div style={{ width: lerp(2000, 30, sq), height: lerp(2000, 30, sq), background: C.leaf }} /></At>}
      <AbsoluteFill style={{ perspective: 1800 }}>
        <AbsoluteFill style={{ transform: `translateY(${leave * 900}px) rotateY(${tilt * 16}deg) rotateX(${tilt * 5}deg) scale(${lerp(1.08, 0.97, p(t, 0.6, 2))})` }}>
          <Panel x={230} y={130} w={90} h={830} at={0.55} dx={-500} title="">
            <div style={{ display: "grid", gap: 30, justifyItems: "center" }}><Mark size={48} />{[0, 1, 2, 3].map((i) => <div key={i} style={{ width: 26, height: 26, borderRadius: 7, border: `2px solid ${i === 1 ? C.mint : "rgba(241,236,221,.35)"}` }} />)}</div>
          </Panel>
          <Panel x={344} y={130} w={370} h={290} at={0.7} dy={-600} title="Execuções · 24 h">
            <div style={{ fontSize: 96, fontWeight: 800, color: C.mint }}>{Math.round(168 * p(t, 0.9, 2))}</div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22 }}><span>Taxa de erro</span><b>{(4.2 * p(t, 0.9, 2)).toFixed(1).replace(".", ",")}%</b></div>
            <div style={{ height: 10, borderRadius: 6, marginTop: 16, background: `linear-gradient(90deg, ${C.mint} ${p(t, 1.1, 2) * 62}%, rgba(0,0,0,.3) 0)` }} />
          </Panel>
          <Panel x={344} y={442} w={370} h={518} at={0.95} dy={700} title="Problemas detectados">
            {[["Loop de ferramenta", "search_orders × 7", C.amber], ["Execução lenta", "11,2 s", C.mint], ["Erro de ferramenta", "refund_api", "#ff8a8a"], ["Custo acima do normal", "prompt v3", C.sand]].map(([a, b, c], i) => (
              <div key={a} style={{ display: "flex", gap: 14, alignItems: "center", padding: "16px 18px", marginBottom: 12, borderRadius: 14, background: "rgba(0,0,0,.26)", opacity: p(t, 1.35 + i * 0.16, 1.7 + i * 0.16), transform: `translateX(${(1 - p(t, 1.35 + i * 0.16, 1.7 + i * 0.16)) * -60}px)` }}>
                <i style={{ width: 14, height: 14, borderRadius: 9, background: c }} />
                <span><b style={{ fontSize: 23, display: "block" }}>{a}</b><span style={{ fontSize: 18, opacity: 0.65 }}>{b}</span></span>
              </div>
            ))}
          </Panel>
          <Panel x={736} y={130} w={560} h={330} at={0.6} dy={500} title="Latência por execução"><div style={{ marginTop: 40 }}><Chart k={p(t, 1, 2.2, INOUT)} /></div></Panel>
          <Panel x={736} y={482} w={560} h={478} at={0.8} dy={600} title="Linha do tempo">
            {rows.map(([n, off, len, loop], i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", height: 62, borderBottom: "1px solid rgba(241,236,221,.1)", fontFamily: MONO, fontSize: 17 }}>
                <span style={{ width: 160 }}>{n}</span>
                <div style={{ marginLeft: off, width: len * p(t, 1.3 + i * 0.17, 1.65 + i * 0.17), height: 20, borderRadius: 5, background: loop ? C.amber : C.accent }} />
              </div>
            ))}
          </Panel>
          <Panel x={1318} y={130} w={372} h={440} at={0.85} dx={600} title="Custo por modelo">
            <div style={{ width: 250, height: 250, margin: "10px auto 26px", borderRadius: "50%", background: `conic-gradient(${C.mint} 0 ${p(t, 1.2, 2.2) * 54}%, ${C.accent} 0 ${p(t, 1.2, 2.2) * 82}%, ${C.sand} 0 ${p(t, 1.2, 2.2) * 100}%, rgba(0,0,0,.3) 0)` }} />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 20 }}><span style={{ color: C.mint }}>● sonnet</span><span style={{ color: C.accent }}>● gpt</span><span style={{ color: C.sand }}>● haiku</span></div>
          </Panel>
          <Panel x={1318} y={592} w={372} h={368} at={1.05} dx={600} title="Comparação de prompts">
            {[["v1", 48], ["v2", 66], ["v3", 91]].map(([v, n], i) => (
              <div key={v} style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 34, fontSize: 26 }}><b style={{ width: 44 }}>{v}</b><div style={{ height: 30, borderRadius: 8, width: Number(n) * 2.8 * p(t, 1.5 + i * 0.15, 2.2 + i * 0.15), background: `linear-gradient(90deg, ${C.moss}, ${C.mint})` }} /></div>
            ))}
          </Panel>
        </AbsoluteFill>
      </AbsoluteFill>
      <At x={kf(t, [[0.9, 1900], [1.6, 1190], [2.6, 1720], [3.6, 1560]])} y={kf(t, [[0.9, 700], [1.6, 400], [2.6, 110], [3.6, 880]])} o={p(t, 0.9, 1.1)}><Mark size={96} glow={C.mint} spin={t * 200} /></At>
      {t > 0.7 && t < 1.7 && <Dash x={kf(t, [[0.7, 1400], [1.7, 760]])} y={kf(t, [[0.7, 560], [1.7, 250]])} len={110} thick={70} r={28} color={C.leaf} />}
    </Dark>
  );
};

export const S11Story: React.FC = () => {
  const t = useT(); // 0..2.0
  const leave = p(t, 1.7, 2, IN);
  return (
    <Dark>
      <Ring x={lerp(300, 520, p(t, 0, 2))} y={760} r={720} color="rgba(42,150,100,.8)" />
      <Blob x={260} y={1180} r={700} color="rgba(70,200,140,.55)" />
      <AbsoluteFill style={{ opacity: 1 - leave, transform: `translateX(${-leave * 500}px)`, fontSize: 112, lineHeight: 1.25 }}>
        <div style={{ position: "absolute", left: 420, top: 330 }}>
          <div><Smear text="Cada passo" at={0.05} dur={0.35} /></div>
          <div style={{ color: C.mint, fontWeight: 800, paddingLeft: lerp(260, 0, p(t, 0.7, 1.1, INOUT)) }}><Smear text="conta" at={0.35} dur={0.25} /></div>
          <div style={{ fontWeight: 300 }}><Selection k={p(t, 0.65, 0.95) * (1 - p(t, 1.5, 1.8))}><Smear text="a " at={0.7} dur={0.1} /><b style={{ color: C.mint }}><Smear text="história" at={0.8} dur={0.45} /></b></Selection></div>
        </div>
      </AbsoluteFill>
      <At x={kf(t, [[0, 1560], [0.6, 1250], [1.3, 1190], [2, 1640]])} y={kf(t, [[0, 640], [0.6, 380], [1.3, 640], [2, 960]])}><Mark size={kf(t, [[0, 40], [1.5, 100], [2, 360]])} tile={C.mint} a={C.forest} b={C.moss} glow={C.mint} spin={t * 150} /></At>
      <Dash x={1500} y={kf(t, [[0, 900], [2, 200]])} len={40} thick={40} color={C.mint} />
    </Dark>
  );
};

const LoopCard: React.FC<{ w: number }> = ({ w }) => (
  <div style={{ width: w, aspectRatio: "2.15", borderRadius: w * 0.05, padding: w * 0.065, boxSizing: "border-box", background: `linear-gradient(120deg, ${C.amber}, ${C.amberHot})`, color: C.night, boxShadow: "0 30px 70px rgba(0,0,0,.45)", position: "relative" }}>
    <div style={{ fontSize: w * 0.052, fontWeight: 700 }}>Severidade alta</div>
    <div style={{ fontSize: w * 0.1, fontWeight: 800, marginTop: w * 0.035 }}>Loop detectado</div>
    <div style={{ fontSize: w * 0.048, fontFamily: MONO, marginTop: w * 0.025 }}>search_orders × 7</div>
    <div style={{ position: "absolute", right: w * 0.06, top: w * 0.05, fontSize: w * 0.15, fontWeight: 800, color: C.forest }}>↻</div>
  </div>
);

export const S12Window: React.FC = () => {
  const t = useT(); // 0..2.9
  const open = p(t, 0, 0.55);
  const pop = p(t, 1.6, 2.2, BACK);
  const leave = p(t, 2.55, 2.9, IN);
  return (
    <Dark>
      {[[0, 240, 480, 590], [480, 0, 960, 240], [1440, 240, 480, 590], [480, 830, 960, 250]].map(([x, y, w, h], i) => (
        <div key={i} style={{ position: "absolute", left: x, top: y, width: w, height: h, background: `linear-gradient(180deg, rgba(36,87,58,${0.12 + 0.06 * i}), rgba(97,184,126,.2))`, border: "1px solid rgba(180,242,166,.08)", opacity: p(t, 0.2 + i * 0.1, 0.7 + i * 0.1) * (1 - leave) }} />
      ))}
      <At x={960} y={lerp(545, 600, pop)} s={lerp(1, 0.9, leave)} o={1 - leave}>
        <div style={{ width: lerp(370, 940, p(t, 0.25, 0.75)), height: 570, ...GLASS, border: `3px solid ${C.mint}`, boxShadow: `0 0 60px rgba(97,184,126,.5)`, display: "flex", opacity: open }}>
          <div style={{ width: 86, background: `linear-gradient(180deg, ${C.mint}, ${C.accent})`, display: "grid", justifyItems: "center", alignContent: "start", gap: 28, paddingTop: 24 }}><Mark size={48} />{[0, 1, 2, 3].map((i) => <i key={i} style={{ width: 24, height: 24, borderRadius: 12, background: "rgba(6,19,12,.35)" }} />)}</div>
          <div style={{ flex: 1, padding: 30, whiteSpace: "normal" }}>
            <div style={{ fontSize: 30, fontWeight: 700 }}>support-agent</div>
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", height: 52, borderBottom: "1px solid rgba(241,236,221,.12)" }}>
                <div style={{ marginLeft: i * 62, width: (i % 2 ? 40 : 150) * p(t, 0.7 + i * 0.09, 1 + i * 0.09), height: 22, borderRadius: 5, background: i % 2 ? C.amber : C.accent }} />
              </div>
            ))}
          </div>
        </div>
      </At>
      <At x={lerp(790, 960, pop)} y={lerp(760, 270, pop) - leave * 80} r={lerp(8, -4, pop)} s={lerp(0.65, 1, pop)} o={p(t, 1.55, 1.7)}><LoopCard w={600} /></At>
      <At x={kf(t, [[0, 760], [0.5, 800], [1.4, 1640], [2.9, 1500]])} y={kf(t, [[0, 940], [0.5, 900], [1.4, 620], [2.9, 330]])}><Mark size={kf(t, [[0, 220], [0.6, 60]])} tile={C.mint} a={C.forest} b={C.moss} glow={C.mint} spin={t * 150} /></At>
    </Dark>
  );
};

export const S13Alerts: React.FC = () => {
  const t = useT(); // 0..1.5
  const leave = p(t, 1.15, 1.5, IN);
  return (
    <Dark>
      <Ring x={lerp(1230, 1330, p(t, 0, 1.5))} y={500} r={600} color="rgba(255,190,70,.42)" />
      <AbsoluteFill style={{ transform: `translateX(${-leave * 1200}px)` }}>
        <At x={560} y={548} style={{ fontSize: 88 }}>
          <b style={{ color: C.mint }}><Smear text="Alertas " at={0.02} dur={0.3} /></b>
          <Selection k={p(t, 0.35, 0.6)}><span style={{ fontWeight: 300 }}><Smear text="automáticos" at={0.3} dur={0.4} /></span></Selection>
        </At>
        <At x={lerp(1500, 1410, p(t, 0, 0.7))} y={550} r={-3} s={p(t, 0, 0.5, BACK)}><LoopCard w={620} /></At>
        <At x={1050} y={500} s={p(t, 0.25, 0.55, BACK)}><Token size={100} kind="tool" /></At>
        <At x={1070} y={650} s={p(t, 0.4, 0.7, BACK)}><Token size={84} kind="llm" /></At>
        <At x={kf(t, [[0, 900], [0.7, 1040], [1.5, 880]])} y={kf(t, [[0, 330], [0.7, 640], [1.5, 600]])}><Mark size={56} tile={C.mint} a={C.forest} b={C.moss} glow={C.mint} spin={t * 240} /></At>
      </AbsoluteFill>
      {/* the next scene's blocks slide in from the right */}
      {[0, 1, 2, 3, 4].map((i) => <div key={i} style={{ position: "absolute", left: lerp(2100 + i * 130, 700 + i * 190, leave), top: i % 2 ? 640 : 380, width: 100, height: i % 2 ? 90 : 220, borderRadius: 12, opacity: leave, background: `linear-gradient(180deg, ${C.mint}, ${C.moss})` }} />)}
    </Dark>
  );
};

export const S14Actions: React.FC = () => {
  const t = useT(); // 0..2.2
  const flat = p(t, 0, 0.6);
  const grid: [number, number, number, number, number][] = [
    [570, 390, 90, 220, 1], [696, 390, 90, 90, 0], [822, 390, 90, 90, 1], [948, 390, 90, 90, 2], [1074, 390, 360, 90, 1],
    [696, 520, 90, 90, 0], [1344, 520, 90, 90, 0],
    [570, 650, 90, 90, 1], [696, 650, 360, 90, 0], [1092, 650, 90, 90, 0], [1218, 650, 90, 90, 1], [1344, 650, 90, 90, 2],
  ];
  const run = p(t, 0.35, 1.15, INOUT);
  const off = p(t, 1.35, 1.8, IN);
  const leave = p(t, 1.9, 2.2, IN);
  return (
    <Dark>
      <Ring x={960} y={900} r={900} color="rgba(40,140,100,.7)" w={12} />
      <AbsoluteFill style={{ perspective: 1400, opacity: 1 - leave }}>
        <AbsoluteFill style={{ transform: `rotateY(${(1 - flat) * -38}deg) scale(${lerp(0.85, 1, flat) + leave * 0.4})` }}>
          {grid.map(([x, y, w, h, kind], i) => (
            <div key={i} style={{ position: "absolute", left: x, top: y + (1 - p(t, i * 0.025, 0.4 + i * 0.025)) * (i % 2 ? 180 : -180), width: w, height: h, borderRadius: 14, boxSizing: "border-box", border: "2px solid rgba(180,242,166,.55)", background: kind === 1 ? `linear-gradient(150deg, ${C.mint}, ${C.moss})` : kind === 0 ? "rgba(97,184,126,.35)" : "transparent", boxShadow: "0 0 26px rgba(97,184,126,.3)" }} />
          ))}
          <svg width={1920} height={1080} style={{ position: "absolute", filter: `drop-shadow(0 0 16px ${C.mint})` }}>
            <path d="M 580 408 H 690 Q 746 408 746 470 V 630 Q 746 695 816 695 H 1262" fill="none" stroke={C.mint} strokeWidth={34} strokeLinecap="round" pathLength={1} strokeDasharray={`${Math.max(run - off, 0)} 2`} strokeDashoffset={-off} />
          </svg>
          <At x={kf(t, [[0.35, 580], [0.55, 740], [0.8, 760], [1.15, 1262]])} y={kf(t, [[0.35, 408], [0.55, 450], [0.8, 695], [1.15, 695]])} o={p(t, 0.35, 0.45)}><Mark size={58} tile={C.cream} spin={t * 280} /></At>
          <At x={1066} y={565} style={{ fontSize: 80 }}><span style={{ fontWeight: 300 }}><Smear text="Replay " at={0.2} dur={0.35} /></span><b style={{ color: C.mint }}><Smear text="e evals" at={0.55} dur={0.35} /></b></At>
        </AbsoluteFill>
      </AbsoluteFill>
    </Dark>
  );
};
