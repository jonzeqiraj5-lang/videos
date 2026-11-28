import { interpolate } from "remotion";
import type { Color, PieceType } from "./three/pieces";
import { easeInOut, squareToXZ, type Timeline } from "./timeline";

export type PieceVisual = {
  id: string;
  type: PieceType;
  color: Color;
  x: number;
  y: number;
  z: number;
  scale: number;
  tilt: number;
  opacity: number;
  visible: boolean;
  moving: boolean;
};

const CAPTURE_OUT = 14; // frames for a captured piece to disappear

/**
 * Computes the position of every piece at a given frame by replaying the
 * timeline's plies. Moving pieces travel on an arc (knights jump higher).
 */
export const getPieceVisuals = (timeline: Timeline, frame: number): PieceVisual[] => {
  const state = new Map<string, PieceVisual>();
  for (const p of timeline.pieces) {
    const [x, z] = squareToXZ(p.square);
    state.set(p.id, {
      id: p.id, type: p.type, color: p.color, x, y: 0, z,
      scale: 1, tilt: 0, opacity: 1, visible: true, moving: false,
    });
  }

  for (const ply of timeline.plies) {
    if (frame < ply.start) break;
    const t = Math.min(1, (frame - ply.start) / ply.duration);
    const e = easeInOut(t);
    const movePiece = (id: string, fromSq: string, toSq: string, jump: number) => {
      const v = state.get(id)!;
      const [fx, fz] = squareToXZ(fromSq);
      const [tx, tz] = squareToXZ(toSq);
      v.x = fx + (tx - fx) * e;
      v.z = fz + (tz - fz) * e;
      v.y = Math.sin(Math.PI * e) * jump;
      // small landing squash
      const land = interpolate(t, [0.85, 0.93, 1], [1, 0.94, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      v.scale = land;
      v.moving = t < 1;
    };
    const dist = Math.hypot(
      ply.from.charCodeAt(0) - ply.to.charCodeAt(0),
      Number(ply.from[1]) - Number(ply.to[1]),
    );
    const jump = ply.piece === "n" ? 0.9 : 0.25 + Math.min(0.45, dist * 0.06);
    movePiece(ply.pieceId, ply.from, ply.to, jump);
    if (ply.castle) movePiece(ply.castle.id, ply.castle.from, ply.castle.to, 0.5);

    if (ply.capture) {
      const v = state.get(ply.capture.id)!;
      const hitFrame = ply.start + ply.duration * 0.72;
      const c = Math.min(1, Math.max(0, (frame - hitFrame) / (CAPTURE_OUT * timeline.fps / 30)));
      if (c > 0) {
        v.y = -c * 0.5;
        v.tilt = c * 0.9;
        v.scale = 1 - c * 0.6;
        v.opacity = 1 - c;
        v.visible = c < 1;
      }
    }
  }
  return [...state.values()];
};

/** Square of the king of `color` at this frame (after completed moves). */
export const kingSquare = (timeline: Timeline, frame: number, color: Color) => {
  const id = color === "w" ? "wk-e1" : "bk-e8";
  let sq = color === "w" ? "e1" : "e8";
  for (const ply of timeline.plies) {
    if (ply.start + ply.duration > frame) break;
    if (ply.pieceId === id) sq = ply.to;
  }
  return sq;
};
