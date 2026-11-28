import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import { useCurrentFrame } from "remotion";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { getPieceVisuals, kingSquare } from "../boardState";
import { getCamera } from "../camera";
import { activeCue, currentPlyIndex, squareToXZ, type Timeline } from "../timeline";
import { getPieceGeometries, getPieceMaterials } from "./pieces";

// ---------- deterministic procedural textures ----------
const rng = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const woodTexture = (seed: number, base: string, grain: string, size = 256) => {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const r = rng(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 70; i++) {
    const y0 = r() * size;
    const amp = 2 + r() * 6;
    const freq = 0.01 + r() * 0.025;
    const ph = r() * 10;
    ctx.strokeStyle = grain;
    ctx.globalAlpha = 0.05 + r() * 0.16;
    ctx.lineWidth = 0.6 + r() * 2.2;
    ctx.beginPath();
    for (let x = 0; x <= size; x += 4) {
      const y = y0 + Math.sin(x * freq + ph) * amp + Math.sin(x * freq * 3.1 + ph) * amp * 0.3;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
};

const frameTexture = () => {
  const size = 1024;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const wood = woodTexture(99, "#2a160b", "#0d0603", 1024).image as HTMLCanvasElement;
  ctx.drawImage(wood, 0, 0);
  const unit = size / 9.6; // frame is 9.6 units wide, board 8
  const border = 0.8 * unit;
  ctx.strokeStyle = "rgba(214,175,96,0.75)";
  ctx.lineWidth = 3;
  ctx.strokeRect(border - 6, border - 6, size - 2 * border + 12, size - 2 * border + 12);
  ctx.fillStyle = "rgba(226,190,115,0.92)";
  ctx.font = `600 ${Math.round(unit * 0.38)}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < 8; i++) {
    const p = border + (i + 0.5) * unit;
    const letter = String.fromCharCode(97 + i);
    ctx.fillText(letter, p, size - border / 2);
    ctx.save();
    ctx.translate(p, border / 2);
    ctx.rotate(Math.PI);
    ctx.fillText(letter, 0, 0);
    ctx.restore();
    ctx.fillText(String(8 - i), border / 2, p);
    ctx.save();
    ctx.translate(size - border / 2, p);
    ctx.rotate(Math.PI);
    ctx.fillText(String(8 - i), 0, 0);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
};

const glowTexture = () => {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.5, "rgba(255,255,255,0.45)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
};

// ---------- Board ----------
const Board: React.FC<{ theme: Timeline["theme"] }> = ({ theme }) => {
  const squares = useMemo(() => {
    const out: { key: string; x: number; z: number; mat: THREE.Material }[] = [];
    for (let f = 0; f < 8; f++) {
      for (let r = 1; r <= 8; r++) {
        const sq = String.fromCharCode(97 + f) + r;
        const light = (f + r) % 2 === 1;
        const green = theme === "green";
        // "green" = classic Chess.com colours (#EBECD0 / #779556) with a faint satin grain
        const tex = green
          ? light
            ? woodTexture(f * 13 + r * 7, "#ebecd0", "#d9dbb8")
            : woodTexture(f * 17 + r * 11 + 500, "#779556", "#6a874b")
          : light
            ? woodTexture(f * 13 + r * 7, "#dcc095", "#9a7346")
            : woodTexture(f * 17 + r * 11 + 500, "#6e4325", "#2e170a");
        tex.rotation = (f + r) % 2 === 0 ? 0 : Math.PI / 2;
        tex.center.set(0.5, 0.5);
        const mat = new THREE.MeshPhysicalMaterial({
          map: tex,
          roughness: light ? 0.32 : 0.28,
          clearcoat: 0.85,
          clearcoatRoughness: 0.08,
        });
        const [x, z] = squareToXZ(sq);
        out.push({ key: sq, x, z, mat });
      }
    }
    return out;
  }, [theme]);
  const frameMat = useMemo(
    () => new THREE.MeshPhysicalMaterial({ map: frameTexture(), roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 }),
    [],
  );
  const sideMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#1c0e06", roughness: 0.4, clearcoat: 0.6 }), []);
  const squareGeo = useMemo(() => new THREE.BoxGeometry(1, 0.08, 1), []);

  return (
    <group>
      {squares.map((s) => (
        <mesh key={s.key} geometry={squareGeo} material={s.mat} position={[s.x, -0.04, s.z]} receiveShadow />
      ))}
      {/* frame: top face carries the coordinates */}
      <mesh position={[0, -0.2, 0]} receiveShadow castShadow material={[sideMat, sideMat, frameMat, sideMat, sideMat, sideMat]}>
        <boxGeometry args={[9.6, 0.38, 9.6]} />
      </mesh>
      {/* table */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.4, 0]} receiveShadow>
        <planeGeometry args={[80, 80]} />
        <meshStandardMaterial color="#0b0a0a" roughness={0.85} />
      </mesh>
    </group>
  );
};

// ---------- Pieces ----------
const Pieces: React.FC<{ frame: number; tl: Timeline }> = ({ frame, tl }) => {
  const geo = getPieceGeometries();
  const mats = getPieceMaterials();
  const visuals = getPieceVisuals(tl, frame);
  return (
    <group>
      {visuals.map((v) =>
        v.visible ? (
          <mesh
            key={v.id}
            geometry={geo[v.type]}
            material={mats[v.color]}
            position={[v.x, v.y, v.z]}
            rotation={[v.tilt, v.type === "n" ? (v.color === "w" ? Math.PI / 2 : -Math.PI / 2) : 0, v.tilt * 0.6]}
            scale={[v.scale, v.scale, v.scale]}
            castShadow
            receiveShadow
          />
        ) : null,
      )}
    </group>
  );
};

// ---------- Highlights + arrows ----------
const COLORS: Record<string, string> = {
  red: "#ff3b3b",
  gold: "#ffc62e",
  green: "#3dff8a",
  blue: "#46a6ff",
  white: "#f2f2f2",
};

const SquareGlow: React.FC<{ square: string; color: string; opacity: number; tex: THREE.Texture }> = ({ square, color, opacity, tex }) => {
  const [x, z] = squareToXZ(square);
  return (
    <group position={[x, 0.006, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <planeGeometry args={[0.98, 0.98]} />
        <meshBasicMaterial color={color} transparent opacity={opacity * 0.42} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} renderOrder={3}>
        <planeGeometry args={[1.9, 1.9]} />
        <meshBasicMaterial map={tex} color={color} transparent opacity={opacity * 0.55} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
    </group>
  );
};

const Arrow: React.FC<{ from: string; to: string; color: string; grow: number; opacity: number }> = ({ from, to, color, grow, opacity }) => {
  const [fx, fz] = squareToXZ(from);
  const [tx, tz] = squareToXZ(to);
  const dx = tx - fx;
  const dz = tz - fz;
  const full = Math.hypot(dx, dz) - 0.25;
  const len = Math.max(0.05, full * grow);
  const shape = useMemo(() => {
    const w = 0.09;
    const hw = 0.26;
    const hl = Math.min(0.5, len * 0.6);
    const s = new THREE.Shape();
    s.moveTo(0.18, -w);
    s.lineTo(len - hl, -w);
    s.lineTo(len - hl, -hw);
    s.lineTo(len, 0);
    s.lineTo(len - hl, hw);
    s.lineTo(len - hl, w);
    s.lineTo(0.18, w);
    s.lineTo(0.18, -w);
    return s;
  }, [len]);
  const angle = Math.atan2(-dz, dx);
  return (
    <group position={[fx, 0.09, fz]} rotation={[0, angle, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={20}>
        <shapeGeometry args={[shape]} />
        <meshBasicMaterial color={color} transparent opacity={0.88 * opacity} depthTest={false} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
};

const Annotations: React.FC<{ frame: number; glow: THREE.Texture; tl: Timeline }> = ({ frame, glow, tl }) => {
  const cue = activeCue(tl, frame);
  const local = frame - cue.start;
  const u = tl.fps / 30; // timings below are authored at 30 fps
  const fadeOut = Math.min(1, Math.max(0, (cue.end - frame) / (8 * u)));
  const fadeIn = Math.min(1, local / (10 * u));
  const pulse = 0.75 + 0.25 * Math.sin(frame / (5 * u));

  // last move squares + check glow
  const pi = currentPlyIndex(tl, frame);
  const last = pi >= 0 ? tl.plies[pi] : null;
  const lastDone = last && frame >= last.start + last.duration * 0.8;
  const checkSq = last && lastDone && (last.check || last.mate) ? kingSquare(tl, frame, last.color === "w" ? "b" : "w") : null;

  return (
    <group>
      {last && lastDone ? (
        <>
          <SquareGlow square={last.from} color="#ffcf6b" opacity={0.45} tex={glow} />
          <SquareGlow square={last.to} color="#ffcf6b" opacity={0.7} tex={glow} />
        </>
      ) : null}
      {checkSq ? <SquareGlow square={checkSq} color="#ff2020" opacity={0.95 * pulse} tex={glow} /> : null}
      {cue.highlights.map(([sq, c], i) => (
        <SquareGlow key={`h${i}`} square={sq} color={COLORS[c] ?? c} opacity={fadeIn * fadeOut * pulse} tex={glow} />
      ))}
      {cue.arrows.map(([a, b, c], i) => {
        const startAt = (8 + i * 10) * u;
        const grow = Math.min(1, Math.max(0, (local - startAt) / (14 * u)));
        return grow > 0 ? <Arrow key={`a${i}`} from={a} to={b} color={COLORS[c] ?? c} grow={grow} opacity={fadeOut} /> : null;
      })}
    </group>
  );
};

// ---------- Environment, lights, camera ----------
const Environment: React.FC = () => {
  const { gl, scene } = useThree();
  useLayoutEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.38;
    scene.background = new THREE.Color("#050506");
    scene.fog = new THREE.Fog("#050506", 22, 55);
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.05;
    return () => {
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
};

const CameraRig: React.FC<{ frame: number; tl: Timeline }> = ({ frame, tl }) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    const c = getCamera(tl, frame);
    camera.position.set(...c.position);
    camera.fov = c.fov;
    camera.near = 0.1;
    camera.far = 120;
    camera.lookAt(...c.target);
    camera.updateProjectionMatrix();
  }, [camera, frame, tl]);
  return null;
};

export const ChessScene: React.FC<{ tl: Timeline }> = ({ tl }) => {
  const frame = useCurrentFrame();
  const glow = useMemo(() => glowTexture(), []);
  return (
    <>
      <Environment />
      <CameraRig frame={frame} tl={tl} />
      <ambientLight intensity={0.12} />
      <hemisphereLight args={["#9fb4ff", "#1a0f08", 0.25]} />
      <spotLight
        position={[5, 15, 7]}
        angle={0.5}
        penumbra={0.85}
        intensity={3.2}
        decay={0}
        color="#fff1dc"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
      />
      <directionalLight position={[-6, 7, -10]} intensity={1.1} color="#7fa2ff" />
      <pointLight position={[-9, 4, 6]} intensity={0.5} decay={0} color="#ffab66" />
      <Board theme={tl.theme} />
      <Pieces frame={frame} tl={tl} />
      <Annotations frame={frame} glow={glow} tl={tl} />
    </>
  );
};
