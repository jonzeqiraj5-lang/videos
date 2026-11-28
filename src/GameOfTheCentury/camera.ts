import { easeInOut, squareToXZ, type ShotSpec, type Timeline } from "./timeline";


type Shot = {
  tx: number; ty: number; tz: number; // look-at target
  dist: number; elev: number; az: number; // spherical offset (degrees)
  drift: number; // degrees per second of slow orbit
  fov: number;
  from?: Partial<Omit<Shot, "from" | "over">>; // optional move-in at shot start
  over?: number; // seconds for the `from` move
};

const CENTER = { tx: 0, ty: 0, tz: 0.4 };

const PRESETS: Record<string, Shot> = {
  intro: {
    ...CENTER, dist: 17, elev: 50, az: 22, drift: 1.6, fov: 40,
    from: { dist: 30, elev: 86, az: -60 }, over: 9,
  },
  overview: { ...CENTER, dist: 16.5, elev: 54, az: 16, drift: 1.4, fov: 40 },
  blackSide: { ...CENTER, dist: 15.5, elev: 44, az: 196, drift: 1.6, fov: 40 },
  kingsideBlack: { tx: 2.2, ty: 0.3, tz: -2.6, dist: 8, elev: 34, az: 150, drift: 2.5, fov: 40 },
  centerLow: { ...CENTER, dist: 12, elev: 30, az: -24, drift: 2, fov: 40 },
  whiteKing: { tx: 0.5, ty: 0.4, tz: 3, dist: 7.5, elev: 30, az: 22, drift: 2, fov: 40 },
  finale: {
    ...CENTER, dist: 17, elev: 62, az: 30, drift: 6, fov: 40,
    from: { dist: 9, elev: 28, az: -40 }, over: 10,
  },
};

const resolve = (spec: ShotSpec): Shot => {
  if (typeof spec === "string") {
    const p = PRESETS[spec];
    if (!p) throw new Error(`Unknown camera preset ${spec}`);
    return p;
  }
  const base = PRESETS[spec.preset ?? "overview"];
  let target = { tx: base.tx, ty: base.ty, tz: base.tz };
  if (spec.focus) {
    const [x, z] = squareToXZ(spec.focus);
    target = { tx: x, ty: 0.35, tz: z };
  }
  return {
    ...base,
    ...target,
    dist: spec.dist ?? base.dist,
    elev: spec.elev ?? base.elev,
    az: spec.az ?? base.az,
    drift: spec.drift ?? base.drift,
    fov: spec.fov ?? base.fov,
    from: undefined,
  };
};

type State = { tx: number; ty: number; tz: number; dist: number; elev: number; az: number; fov: number };

const stateAt = (shot: Shot, shotStart: number, frame: number, fps: number): State => {
  const secs = (frame - shotStart) / fps;
  let s: State = { tx: shot.tx, ty: shot.ty, tz: shot.tz, dist: shot.dist, elev: shot.elev, az: shot.az, fov: shot.fov };
  if (shot.from && shot.over) {
    const k = easeInOut(Math.min(1, Math.max(0, secs / shot.over)));
    const f = shot.from;
    const lerp = (a: number | undefined, b: number) => (a === undefined ? b : a + (b - a) * k);
    s = { ...s, dist: lerp(f.dist, s.dist), elev: lerp(f.elev, s.elev), az: lerp(f.az, s.az) };
  }
  s.az += shot.drift * secs;
  return s;
};

const mix = (a: State, b: State, k: number): State => {
  let daz = ((b.az - a.az) % 360 + 540) % 360 - 180; // shortest way round
  return {
    tx: a.tx + (b.tx - a.tx) * k,
    ty: a.ty + (b.ty - a.ty) * k,
    tz: a.tz + (b.tz - a.tz) * k,
    dist: a.dist + (b.dist - a.dist) * k,
    elev: a.elev + (b.elev - a.elev) * k,
    az: a.az + daz * k,
    fov: a.fov + (b.fov - a.fov) * k,
  };
};

type Resolved = { frame: number; transition: number; spec: Shot }[];
const cache = new WeakMap<Timeline, Resolved>();

export const getCamera = (timeline: Timeline, frame: number) => {
  let resolved = cache.get(timeline);
  if (!resolved) {
    resolved = timeline.shots.map((s) => ({ ...s, spec: resolve(s.shot) }));
    cache.set(timeline, resolved);
  }
  let i = 0;
  for (let k = 0; k < resolved.length; k++) if (resolved[k].frame <= frame) i = k;
  const cur = resolved[i];
  let st = stateAt(cur.spec, cur.frame, frame, timeline.fps);
  if (i > 0 && frame < cur.frame + cur.transition) {
    const prev = resolved[i - 1];
    const from = stateAt(prev.spec, prev.frame, frame, timeline.fps);
    const k = easeInOut((frame - cur.frame) / cur.transition);
    st = mix(from, st, k);
  }
  // subtle handheld breathing
  const t = frame / timeline.fps;
  const breathe = Math.sin(t * 0.7) * 0.25 + Math.sin(t * 1.3) * 0.12;
  const el = ((st.elev + breathe) * Math.PI) / 180;
  const az = (st.az * Math.PI) / 180;
  const position: [number, number, number] = [
    st.tx + st.dist * Math.sin(az) * Math.cos(el),
    st.ty + st.dist * Math.sin(el),
    st.tz + st.dist * Math.cos(az) * Math.cos(el),
  ];
  return { position, target: [st.tx, st.ty, st.tz] as [number, number, number], fov: st.fov };
};
