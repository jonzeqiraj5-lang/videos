import { AbsoluteFill, Easing, Html5Audio, Img, interpolate, spring, staticFile, useCurrentFrame } from "remotion";
import { fontFamily as sans } from "../TikTokVideo/fonts";
import { activeCue, currentPlyIndex, type Timeline } from "../GameOfTheCentury/timeline";
import data from "../GameOfTheCentury/data/alien-gambit.json";

const tl = data as unknown as Timeline & { exampleFromPly: number | null };

// ---------- palette ----------
const DARK = "#174B3A";
const LIGHT = "#E9DFC5";
const ACCENT = "#26382E";
const BG = "#0F1613";
const GOLD = "#E9C46A";
const COLORS: Record<string, string> = { red: "#E5484D", gold: GOLD, green: "#4CC38A", white: "#F3EAD3", blue: "#5BA4F0" };

// ---------- layout (px, 1080x1920) ----------
const SQ = 115;
const BOARD = SQ * 8; // 920
const FRAME = 22;
const OUTER = BOARD + FRAME * 2; // 964
const OUTER_LEFT = (1080 - OUTER) / 2;
const OUTER_TOP = 430;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.45, 0, 0.55, 1);
const u = tl.fps / 30; // timings below are authored at 30 fps

/** square -> top-left px inside the board (white at the bottom) */
const sqXY = (sq: string): [number, number] => {
  const f = sq.charCodeAt(0) - 97;
  const r = Number(sq[1]);
  return [f * SQ, (8 - r) * SQ];
};
const center = (sq: string): [number, number] => {
  const [x, y] = sqXY(sq);
  return [x + SQ / 2, y + SQ / 2];
};

// ---------- piece state (pieces never teleport: they glide; captured ones fly to a tray) ----------
type PieceState = { id: string; code: string; x: number; y: number; scale: number; lift: number; z: number };

const TRAY_SLOT = 64;
const TRAY_SCALE = 0.5;
const trayPos = (color: "w" | "b", index: number): [number, number] => {
  // captured white pieces collect above the board (Black's side), black pieces below.
  // Returned value is the top-left of a full-size square whose centre is the tray slot.
  const cx = 32 + index * TRAY_SLOT;
  const cy = color === "w" ? -FRAME - 38 : BOARD + FRAME + 38;
  return [cx - SQ / 2, cy - SQ / 2];
};

const pieceStates = (frame: number): PieceState[] => {
  const state = new Map<string, PieceState>();
  for (const p of tl.pieces) {
    const [x, y] = sqXY(p.square);
    state.set(p.id, { id: p.id, code: p.color + p.type.toUpperCase(), x, y, scale: 1, lift: 0, z: 1 });
  }
  const captured = { w: 0, b: 0 };
  for (const ply of tl.plies) {
    if (frame < ply.start) break;
    const t = Math.min(1, (frame - ply.start) / ply.duration);
    const e = ease(t);
    const glide = (id: string, from: string, to: string, knight: boolean) => {
      const s = state.get(id)!;
      const [fx, fy] = sqXY(from);
      const [tx, ty] = sqXY(to);
      s.x = fx + (tx - fx) * e;
      s.y = fy + (ty - fy) * e - (knight ? Math.sin(Math.PI * e) * 26 : 0);
      s.lift = Math.sin(Math.PI * e);
      s.scale = 1 + 0.12 * s.lift;
      s.z = t < 1 ? 10 : 1;
    };
    glide(ply.pieceId, ply.from, ply.to, ply.piece === "n");
    if (ply.castle) glide(ply.castle.id, ply.castle.from, ply.castle.to, false);
    if (ply.capture) {
      const s = state.get(ply.capture.id)!;
      const color = s.code[0] as "w" | "b";
      const slot = captured[color]++;
      const hit = ply.start + ply.duration * 0.78;
      const k = ease(interpolate(frame, [hit, hit + 16 * u], [0, 1], clamp));
      if (frame >= hit) {
        const [cx, cy] = sqXY(ply.capture.square);
        const [tx, ty] = trayPos(color, slot);
        s.x = cx + (tx - cx) * k;
        s.y = cy + (ty - cy) * k - Math.sin(Math.PI * k) * 60;
        s.scale = 1 - (1 - TRAY_SCALE) * k;
        s.lift = Math.sin(Math.PI * k) * 0.6;
        s.z = 5;
      }
    }
  }
  return [...state.values()];
};

const kingSquare = (frame: number, color: "w" | "b") => {
  const id = color === "w" ? "wk-e1" : "bk-e8";
  let sq = color === "w" ? "e1" : "e8";
  for (const ply of tl.plies) {
    if (ply.start + ply.duration > frame) break;
    if (ply.pieceId === id) sq = ply.to;
  }
  return sq;
};

// ---------- camera: smooth zoom/pan between shots ----------
type Cam = { x: number; y: number; zoom: number };
const shotCam = (spec: unknown): Cam => {
  const s = (typeof spec === "object" && spec ? spec : {}) as { focus?: string; zoom?: number };
  const [x, y] = s.focus ? center(s.focus) : [BOARD / 2, BOARD / 2];
  return { x, y, zoom: s.zoom ?? 1 };
};
const camera = (frame: number): Cam => {
  const shots = tl.shots;
  let i = 0;
  for (let k = 0; k < shots.length; k++) if (shots[k].frame <= frame) i = k;
  const cur = shotCam(shots[i].shot);
  const drift = 1 + Math.min(0.05, ((frame - shots[i].frame) / tl.fps) * 0.006); // slow push-in
  let cam = { ...cur, zoom: cur.zoom * drift };
  if (i > 0 && frame < shots[i].frame + shots[i].transition) {
    const prev = shotCam(shots[i - 1].shot);
    const prevDrift = 1 + Math.min(0.05, ((frame - shots[i - 1].frame) / tl.fps) * 0.006);
    const k = ease((frame - shots[i].frame) / shots[i].transition);
    cam = {
      x: prev.x + (cam.x - prev.x) * k,
      y: prev.y + (cam.y - prev.y) * k,
      zoom: prev.zoom * prevDrift + (cam.zoom - prev.zoom * prevDrift) * k,
    };
  }
  return cam;
};

// ---------- board pieces ----------
const BoardSquares: React.FC = () => (
  <>
    {Array.from({ length: 64 }, (_, i) => {
      const f = i % 8;
      const r = 8 - Math.floor(i / 8);
      const light = (f + r) % 2 === 1;
      return (
        <div key={i} style={{ position: "absolute", left: f * SQ, top: (8 - r) * SQ, width: SQ, height: SQ, background: light ? LIGHT : DARK }}>
          {f === 0 ? (
            <span style={{ position: "absolute", left: 6, top: 4, fontFamily: sans, fontWeight: 700, fontSize: 20, color: light ? DARK : LIGHT, opacity: 0.85 }}>{r}</span>
          ) : null}
          {r === 1 ? (
            <span style={{ position: "absolute", right: 7, bottom: 3, fontFamily: sans, fontWeight: 700, fontSize: 20, color: light ? DARK : LIGHT, opacity: 0.85 }}>
              {String.fromCharCode(97 + f)}
            </span>
          ) : null}
        </div>
      );
    })}
  </>
);

const SquareFill: React.FC<{ sq: string; color: string; alpha: number; ring?: boolean }> = ({ sq, color, alpha, ring }) => {
  const [x, y] = sqXY(sq);
  return (
    <div
      style={{
        position: "absolute", left: x, top: y, width: SQ, height: SQ,
        background: color, opacity: alpha,
        boxShadow: ring ? `inset 0 0 0 6px ${color}` : undefined,
      }}
    />
  );
};

const CheckGlow: React.FC<{ sq: string; alpha: number }> = ({ sq, alpha }) => {
  const [x, y] = sqXY(sq);
  return (
    <div style={{ position: "absolute", left: x, top: y, width: SQ, height: SQ, opacity: alpha, background: "radial-gradient(circle, rgba(229,72,77,0.95) 0%, rgba(229,72,77,0.55) 45%, rgba(229,72,77,0) 72%)" }} />
  );
};

const arrowPath = (a: string, b: string) => {
  const [x1, y1] = center(a);
  const [x2, y2] = center(b);
  const df = Math.abs(a.charCodeAt(0) - b.charCodeAt(0));
  const dr = Math.abs(Number(a[1]) - Number(b[1]));
  if ((df === 1 && dr === 2) || (df === 2 && dr === 1)) {
    // knight move: draw the classic L shape (long leg first)
    const mid: [number, number] = dr === 2 ? [x1, y2] : [x2, y1];
    return { d: `M ${x1} ${y1} L ${mid[0]} ${mid[1]} L ${x2} ${y2}`, len: Math.hypot(mid[0] - x1, mid[1] - y1) + Math.hypot(x2 - mid[0], y2 - mid[1]) };
  }
  return { d: `M ${x1} ${y1} L ${x2} ${y2}`, len: Math.hypot(x2 - x1, y2 - y1) };
};

const Arrows: React.FC<{ arrows: [string, string, string][]; local: number; fade: number }> = ({ arrows, local, fade }) => (
  <svg width={BOARD} height={BOARD} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
    <defs>
      {Object.entries(COLORS).map(([k, c]) => (
        <marker key={k} id={`head-${k}`} viewBox="0 0 10 10" refX="5.2" refY="5" markerWidth="3.1" markerHeight="3.1" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={c} />
        </marker>
      ))}
    </defs>
    {arrows.map(([a, b, c], i) => {
      const { d, len } = arrowPath(a, b);
      const grow = ease(interpolate(local, [(6 + i * 10) * u, (22 + i * 10) * u], [0, 1], clamp));
      if (grow <= 0) return null;
      const trimmed = len - 34; // stop short of the square centre so the head sits nicely
      return (
        <path
          key={i}
          d={d}
          fill="none"
          stroke={COLORS[c] ?? c}
          strokeWidth={21}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={`${trimmed * grow} ${len + 100}`}
          markerEnd={grow > 0.96 ? `url(#head-${c in COLORS ? c : "gold"})` : undefined}
          opacity={0.88 * fade}
        />
      );
    })}
  </svg>
);

const Pieces: React.FC<{ frame: number }> = ({ frame }) => {
  const ps = pieceStates(frame).sort((a, b) => a.z - b.z);
  return (
    <>
      {ps.map((p) => (
        <div
          key={p.id}
          style={{
            position: "absolute", left: p.x, top: p.y, width: SQ, height: SQ, zIndex: p.z,
            transform: `scale(${p.scale})`,
            filter: `drop-shadow(0 ${4 + p.lift * 16}px ${5 + p.lift * 14}px rgba(0,0,0,${0.35 + p.lift * 0.2}))`,
          }}
        >
          <Img src={staticFile(`pieces2d/${p.code}.svg`)} style={{ width: SQ, height: SQ }} />
        </div>
      ))}
    </>
  );
};

const BoardStage: React.FC<{ frame: number }> = ({ frame }) => {
  const cue = activeCue(tl, frame);
  const local = frame - cue.start;
  const fade = interpolate(frame, [cue.end - 8 * u, cue.end], [1, 0], clamp);
  const fadeIn = interpolate(local, [0, 10 * u], [0, 1], clamp);
  const pulse = 0.72 + 0.28 * Math.sin(frame / (5 * u));
  const pi = currentPlyIndex(tl, frame);
  const last = pi >= 0 ? tl.plies[pi] : null;
  const landed = last && frame >= last.start + last.duration * 0.85;
  const checkSq = last && landed && (last.check || last.mate) ? kingSquare(frame, last.color === "w" ? "b" : "w") : null;

  const blackTray = tl.plies.filter((p) => p.capture && p.color === "w" && frame >= p.start + p.duration * 0.78).length;
  const cam = camera(frame);
  const W = OUTER;
  // pan so the focus point moves toward the screen centre, without exposing empty space
  let dx = -(cam.x + FRAME - W / 2) * cam.zoom;
  let dy = -(cam.y + FRAME - W / 2) * cam.zoom;
  const maxX = Math.max(0, (W * cam.zoom - 1080) / 2 + 30);
  const maxY = Math.max(0, (W * cam.zoom - W) / 2 + 40);
  dx = Math.max(-maxX, Math.min(maxX, dx));
  dy = Math.max(-maxY, Math.min(maxY, dy));

  return (
    <div
      style={{
        position: "absolute", left: OUTER_LEFT, top: OUTER_TOP, width: W, height: W,
        transform: `translate(${dx}px, ${dy}px) scale(${cam.zoom})`, transformOrigin: "50% 50%",
      }}
    >
      {/* charcoal frame */}
      <div style={{ position: "absolute", inset: 0, background: ACCENT, borderRadius: 18, boxShadow: "0 30px 80px rgba(0,0,0,0.55), inset 0 0 0 2px rgba(233,223,197,0.12)" }} />
      <div style={{ position: "absolute", left: FRAME, top: FRAME, width: BOARD, height: BOARD, overflow: "visible" }}>
        <div style={{ position: "absolute", inset: 0, overflow: "hidden", borderRadius: 4 }}>
          <BoardSquares />
          {last && landed ? (
            <>
              <SquareFill sq={last.from} color={GOLD} alpha={0.32} />
              <SquareFill sq={last.to} color={GOLD} alpha={0.48} />
            </>
          ) : null}
          {cue.highlights.map(([sq, c], i) => (
            <SquareFill key={i} sq={sq} color={COLORS[c] ?? c} alpha={0.55 * pulse * fadeIn * fade} ring />
          ))}
          {checkSq ? <CheckGlow sq={checkSq} alpha={0.85 + 0.15 * pulse} /> : null}
        </div>
        {blackTray > 0 ? (
          <div
            style={{
              position: "absolute", left: 0, top: BOARD + FRAME + 6, height: 64, borderRadius: 14,
              width: 8 + blackTray * TRAY_SLOT, background: "rgba(233,223,197,0.88)",
            }}
          />
        ) : null}
        <Pieces frame={frame} />
        <Arrows arrows={cue.arrows} local={local} fade={fade} />
      </div>
    </div>
  );
};

// ---------- 2D overlays ----------
const Header: React.FC<{ frame: number }> = ({ frame }) => {
  const titleCue = tl.cues.find((c) => c.title)!;
  const endCue = tl.cues.find((c) => c.endCard);
  const show = interpolate(frame, [titleCue.end - 6 * u, titleCue.end + 10 * u], [0, 1], clamp) * (endCue ? interpolate(frame, [endCue.start - 6 * u, endCue.start + 6 * u], [1, 0], clamp) : 1);
  const pi = currentPlyIndex(tl, frame);
  const ply = pi >= 0 ? tl.plies[pi] : null;
  const label = ply ? `${ply.moveNumber}${ply.color === "w" ? "." : "…"} ${ply.san}` : "";
  const example = tl.exampleFromPly && ply && ply.ply >= tl.exampleFromPly;
  return (
    <div style={{ position: "absolute", top: 180, left: 0, right: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 14, opacity: show }}>
      <div style={{ fontFamily: sans, fontWeight: 900, fontSize: 40, letterSpacing: 4, color: LIGHT }}>THE ALIEN GAMBIT 👽</div>
      <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
        {label ? (
          <div style={{ fontFamily: sans, fontWeight: 800, fontSize: 34, color: BG, background: GOLD, padding: "6px 26px", borderRadius: 999 }}>{label}</div>
        ) : null}
        {example ? (
          <div style={{ fontFamily: sans, fontWeight: 700, fontSize: 22, letterSpacing: 2, color: LIGHT, border: `2px solid rgba(233,223,197,0.45)`, padding: "6px 16px", borderRadius: 999 }}>
            EXAMPLE LINE · ENGINE-CHECKED
          </div>
        ) : null}
      </div>
    </div>
  );
};

const HookCard: React.FC<{ frame: number }> = ({ frame }) => {
  const titleCue = tl.cues.find((c) => c.title)!;
  const hookEnd = tl.cues[1]?.end ?? titleCue.end;
  if (frame > hookEnd + 12 * u) return null;
  const s = spring({ frame: frame - 4 * u, fps: tl.fps, config: { damping: 200 } });
  const out = interpolate(frame, [hookEnd - 10 * u, hookEnd + 10 * u], [1, 0], clamp);
  const alien = spring({ frame: frame - 70 * u, fps: tl.fps, config: { damping: 10, stiffness: 120 } });
  return (
    <div style={{ position: "absolute", top: 170, left: 0, right: 0, textAlign: "center", opacity: out }}>
      <div style={{ fontFamily: sans, fontWeight: 700, fontSize: 26, letterSpacing: 8, color: GOLD, opacity: s }}>{tl.subtitle.toUpperCase()}</div>
      <div style={{ fontFamily: sans, fontWeight: 900, fontSize: 96, lineHeight: 1.02, color: LIGHT, marginTop: 14, transform: `translateY(${(1 - s) * 30}px)`, opacity: s }}>
        THE ALIEN
        <br />
        GAMBIT <span style={{ display: "inline-block", transform: `scale(${alien}) rotate(${(1 - alien) * -40}deg)` }}>👽</span>
      </div>
    </div>
  );
};

const Badge: React.FC<{ frame: number }> = ({ frame }) => {
  const cue = activeCue(tl, frame);
  if (!cue.badge || frame < cue.badgeFrame) return null;
  const s = spring({ frame: frame - cue.badgeFrame, fps: tl.fps, config: { damping: 12, stiffness: 170 } });
  const out = interpolate(frame, [cue.badgeFrame + 55 * u, cue.badgeFrame + 70 * u], [1, 0], clamp);
  const bad = cue.badge.includes("?") && !cue.badge.includes("!?");
  const mate = cue.badge.includes("#");
  return (
    <div style={{ position: "absolute", top: 820, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: out, zIndex: 50 }}>
      <div
        style={{
          fontFamily: sans, fontWeight: 900, fontSize: mate ? 120 : 100, color: bad ? "#fff" : BG,
          background: bad ? COLORS.red : mate ? GOLD : LIGHT, padding: "10px 46px", borderRadius: 28,
          transform: `scale(${0.5 + 0.5 * s})`, opacity: Math.min(1, s * 1.5),
          boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
        }}
      >
        {cue.badge}
      </div>
    </div>
  );
};

const Subtitles: React.FC<{ frame: number }> = ({ frame }) => {
  const cue = activeCue(tl, frame);
  const cap = cue.captions.find((c) => frame >= c.start - 2 * u && frame <= c.end + 6 * u);
  if (!cap) return null;
  const appear = interpolate(frame, [cap.start - 2 * u, cap.start + 4 * u], [0, 1], clamp);
  return (
    <div style={{ position: "absolute", top: 1470, left: 60, right: 60, display: "flex", justifyContent: "center", zIndex: 40 }}>
      <div
        style={{
          fontFamily: sans, fontWeight: 800, fontSize: 56, lineHeight: 1.2, textAlign: "center", color: LIGHT,
          padding: "16px 30px", borderRadius: 22, background: "rgba(15,22,19,0.82)", border: "2px solid rgba(233,223,197,0.12)",
          opacity: appear, transform: `translateY(${(1 - appear) * 12}px)`,
        }}
      >
        {cap.words.map((w, i) => {
          const active = frame >= w.start && frame < w.end + 2 * u;
          return (
            <span key={i} style={{ color: active ? GOLD : LIGHT }}>
              {w.w}
              {i < cap.words.length - 1 ? " " : ""}
            </span>
          );
        })}
      </div>
    </div>
  );
};

const EndCard: React.FC<{ frame: number }> = ({ frame }) => {
  const cue = tl.cues.find((c) => c.endCard);
  if (!cue || frame < cue.start) return null;
  const s = spring({ frame: frame - cue.start, fps: tl.fps, config: { damping: 14, stiffness: 120 } });
  const s2 = spring({ frame: frame - cue.start - 14 * u, fps: tl.fps, config: { damping: 9, stiffness: 150 } });
  const txt = tl.endCardText!;
  return (
    <div style={{ position: "absolute", top: 165, left: 0, right: 0, textAlign: "center", zIndex: 60 }}>
      <div style={{ fontFamily: sans, fontWeight: 900, fontSize: 70, color: LIGHT, letterSpacing: 3, opacity: s, transform: `translateY(${(1 - s) * -20}px)` }}>{txt.title}</div>
      <div
        style={{
          fontFamily: sans, fontWeight: 900, fontSize: 112, color: GOLD, letterSpacing: 6, marginTop: 4,
          transform: `scale(${0.6 + 0.4 * s2})`, opacity: Math.min(1, s2 * 1.4), textShadow: "0 0 40px rgba(233,196,106,0.45)",
        }}
      >
        {txt.subtitle}
      </div>
    </div>
  );
};

export const AlienGambit: React.FC = () => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 14 * u], [1, 0], clamp);
  const mateCue = tl.cues.find((c) => c.badge?.includes("#"));
  const flash = mateCue ? interpolate(frame - mateCue.badgeFrame, [0, 3 * u, 20 * u], [0, 0.35, 0], clamp) : 0;
  return (
    <AbsoluteFill style={{ background: BG }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 55% at 50% 50%, rgba(23,75,58,0.35) 0%, rgba(15,22,19,0) 70%)" }} />
      <BoardStage frame={frame} />
      <Header frame={frame} />
      <HookCard frame={frame} />
      <Badge frame={frame} />
      <Subtitles frame={frame} />
      <EndCard frame={frame} />
      {flash > 0 ? <AbsoluteFill style={{ background: `rgba(233,196,106,${flash})` }} /> : null}
      <AbsoluteFill style={{ background: "#000", opacity: fadeIn }} />
      <Html5Audio src={staticFile(`chess/${tl.name}.m4a`)} />
    </AbsoluteFill>
  );
};

export const alienTimeline = tl;
