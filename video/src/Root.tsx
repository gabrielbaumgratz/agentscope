import React from "react";
import { AbsoluteFill, Composition, Sequence } from "remotion";
import { S1Spark, S2Orbits, S3Question, S4WhatIf } from "./opening";
import { S5Product, S6Circle, S7Stack, S8Clarity, S9Framed } from "./middle";
import { S10Dashboard, S11Story, S12Window, S13Alerts, S14Actions } from "./product";
import { S15Crafted, S16Because, S17Works, S18Ready } from "./closing";
import { C } from "./kit";

const FPS = 30;
const END = 47.35;

/** Start time of each scene in seconds, matched to the reference cut points. */
const TIMELINE: [React.FC, number][] = [
  [S1Spark, 0],
  [S2Orbits, 2.4],
  [S3Question, 5.4],
  [S4WhatIf, 6.75],
  [S5Product, 10.05],
  [S6Circle, 13.85],
  [S7Stack, 15.45],
  [S8Clarity, 17.25],
  [S9Framed, 19.65],
  [S10Dashboard, 23.85],
  [S11Story, 27.45],
  [S12Window, 29.4],
  [S13Alerts, 32.3],
  [S14Actions, 33.75],
  [S15Crafted, 35.9],
  [S16Because, 38.4],
  [S17Works, 41.9],
  [S18Ready, 43.85],
];
/** Scenes that open over the previous one, so that one stays underneath a little longer. */
const OVERLAP: Record<number, number> = { 3: 0.8 };

const Motion: React.FC = () => (
  <AbsoluteFill style={{ background: C.night }}>
    {TIMELINE.map(([Scene, start], i) => {
      const next = TIMELINE[i + 1]?.[1] ?? END;
      const from = Math.round(start * FPS);
      return (
        <Sequence key={i} from={from} durationInFrames={Math.round((next + (OVERLAP[i] ?? 0)) * FPS) - from} name={Scene.name || `scene ${i + 1}`}>
          <Scene />
        </Sequence>
      );
    })}
  </AbsoluteFill>
);

export const Root: React.FC = () => <Composition id="Motion" component={Motion} width={1920} height={1080} fps={FPS} durationInFrames={Math.round(END * FPS)} />;
