import { Easing, interpolate } from "remotion";
import type { Color, PieceType } from "./three/pieces";

export type Ply = {
  ply: number;
  moveNumber: number;
  color: Color;
  san: string;
  piece: PieceType;
  from: string;
  to: string;
  pieceId: string;
  check: boolean;
  mate: boolean;
  capture: { square: string; id: string; type: PieceType } | null;
  castle: { from: string; to: string; id: string } | null;
  start: number;
  duration: number;
};

export type ShotSpec =
  | string
  | {
      preset?: string;
      focus?: string;
      dist?: number;
      elev?: number;
      az?: number;
      drift?: number;
      fov?: number;
    };

export type Caption = { start: number; end: number; words: { w: string; start: number; end: number }[] };

export type Cue = {
  id: string;
  section: string;
  start: number;
  end: number;
  narrStart: number;
  narrEnd: number;
  text: string | null;
  captions: Caption[];
  arrows: [string, string, string][];
  highlights: [string, string][];
  badge: string | null;
  badgeFrame: number;
  title: boolean;
  endCard: boolean;
};

export type Timeline = {
  name: string;
  title: string;
  subtitle: string;
  theme: "wood" | "green";
  players: { white: string; whiteSub: string; black: string; blackSub: string } | null;
  endCardText: { kicker?: string; title: string; subtitle?: string } | null;
  fps: number;
  durationInFrames: number;
  headers: Record<string, string>;
  pieces: { id: string; color: Color; type: PieceType; square: string }[];
  plies: Ply[];
  cues: Cue[];
  shots: { frame: number; shot: ShotSpec; transition: number }[];
  sfx: { frame: number; kind: string }[];
  voice: { id: string; file: string; frame: number; duration: number }[];
  music: { section: string; start: number; end: number }[];
};


/** Board coordinates: a1 at (-3.5, +3.5), h8 at (+3.5, -3.5). White sits at +z. */
export const squareToXZ = (sq: string): [number, number] => {
  const file = sq.charCodeAt(0) - 97;
  const rank = Number(sq[1]);
  return [file - 3.5, 4.5 - rank - 0];
};

export const activeCue = (timeline: Timeline, frame: number) => {
  const cues = timeline.cues;
  let lo = 0;
  for (let i = 0; i < cues.length; i++) if (cues[i].start <= frame) lo = i;
  return cues[lo];
};

export const easeInOut = Easing.bezier(0.45, 0, 0.55, 1);

export const progress = (frame: number, start: number, duration: number, easing = easeInOut) =>
  interpolate(frame, [start, start + Math.max(1, duration)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing,
  });

/** Last ply that has started at this frame (or null before the first move). */
export const currentPlyIndex = (timeline: Timeline, frame: number) => {
  let idx = -1;
  for (let i = 0; i < timeline.plies.length; i++) {
    if (timeline.plies[i].start <= frame) idx = i;
    else break;
  }
  return idx;
};
