import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";
export type Color = "w" | "b";

const SEGMENTS = 64;
/** Overall piece scale relative to a 1-unit square. */
const S = 1.12;

type Pt = [number, number];

const arc = (cx: number, cy: number, r: number, a0: number, a1: number, steps = 14): Pt[] => {
  const pts: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
};

/** Shared turned base used by every piece: foot, bevel, and a small cove. */
const base = (r = 0.36): Pt[] => [
  [0, 0],
  [r, 0],
  [r, 0.035],
  ...arc(r - 0.03, 0.06, 0.03, -Math.PI / 2 + Math.PI / 2, Math.PI / 2, 6),
  [r - 0.05, 0.09],
  ...arc(r - 0.05, 0.12, 0.03, -Math.PI / 2, -Math.PI, 5),
  [r - 0.08, 0.13],
  [r - 0.06, 0.16],
  [r - 0.11, 0.18],
];

const lathe = (pts: Pt[]) => {
  const v = pts.map(([x, y]) => new THREE.Vector2(Math.max(0, x) * S, y * S));
  const g = new THREE.LatheGeometry(v, SEGMENTS);
  g.computeVertexNormals();
  return g;
};

const sphere = (r: number, x: number, y: number, z: number) => {
  const g = new THREE.SphereGeometry(r * S, 24, 16);
  g.translate(x * S, y * S, z * S);
  return g;
};

const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
  const g = new THREE.BoxGeometry(w * S, h * S, d * S, 1, 1, 1);
  g.translate(x * S, y * S, z * S);
  return g;
};

const merge = (geoms: THREE.BufferGeometry[]) => {
  const prepared = geoms.map((g) => {
    const ng = g.index ? g.toNonIndexed() : g;
    ng.deleteAttribute("uv");
    return ng;
  });
  const m = mergeGeometries(prepared, false)!;
  m.computeVertexNormals();
  return m;
};

const pawn = () =>
  merge([
    lathe([
      ...base(0.33),
      [0.2, 0.2],
      [0.15, 0.24],
      [0.11, 0.34],
      [0.1, 0.4],
      [0.17, 0.42],
      [0.18, 0.445],
      [0.11, 0.47],
      ...arc(0, 0.575, 0.13, -Math.PI / 2 + 0.55, Math.PI / 2, 16),
    ]),
  ]);

const rook = () => {
  const body = lathe([
    ...base(0.36),
    [0.25, 0.2],
    [0.22, 0.26],
    [0.2, 0.52],
    [0.22, 0.56],
    [0.27, 0.58],
    [0.28, 0.64],
    [0.27, 0.66],
    [0.27, 0.72],
    [0.18, 0.72],
    [0.18, 0.68],
    [0, 0.68],
  ]);
  const merlons: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const g = new THREE.BoxGeometry(0.12 * S, 0.09 * S, 0.1 * S);
    g.translate(0, 0.765 * S, 0.225 * S);
    g.rotateY(a);
    merlons.push(g);
  }
  return merge([body, ...merlons]);
};

const bishop = () =>
  merge([
    lathe([
      ...base(0.35),
      [0.22, 0.2],
      [0.15, 0.26],
      [0.1, 0.46],
      [0.09, 0.52],
      [0.18, 0.54],
      [0.19, 0.57],
      [0.12, 0.6],
      [0.15, 0.64],
      [0.17, 0.7],
      [0.165, 0.76],
      [0.14, 0.83],
      [0.09, 0.9],
      [0.04, 0.93],
      [0.045, 0.945],
      ...arc(0, 0.985, 0.05, -Math.PI / 2 + 0.3, Math.PI / 2, 10),
    ]),
  ]);

const queen = () => {
  const body = lathe([
    ...base(0.38),
    [0.24, 0.2],
    [0.17, 0.27],
    [0.12, 0.5],
    [0.11, 0.6],
    [0.2, 0.63],
    [0.21, 0.66],
    [0.13, 0.69],
    [0.14, 0.74],
    [0.2, 0.86],
    [0.235, 0.92],
    [0.2, 0.93],
    [0.12, 0.95],
    [0.06, 0.99],
    ...arc(0, 1.04, 0.065, -Math.PI / 2 + 0.4, Math.PI / 2, 10),
  ]);
  const pearls: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    pearls.push(sphere(0.035, Math.cos(a) * 0.215, 0.935, Math.sin(a) * 0.215));
  }
  return merge([body, ...pearls]);
};

const king = () =>
  merge([
    lathe([
      ...base(0.39),
      [0.25, 0.2],
      [0.18, 0.27],
      [0.13, 0.52],
      [0.12, 0.62],
      [0.21, 0.65],
      [0.22, 0.68],
      [0.14, 0.71],
      [0.15, 0.76],
      [0.21, 0.9],
      [0.22, 0.95],
      [0.16, 0.98],
      [0.1, 1.0],
      [0.06, 1.02],
      [0, 1.02],
    ]),
    box(0.06, 0.24, 0.06, 0, 1.13, 0),
    box(0.18, 0.06, 0.06, 0, 1.15, 0),
  ]);

const knight = () => {
  const foot = lathe([...base(0.37), [0.24, 0.2], [0.22, 0.23], [0.2, 0.25], [0, 0.25]]);
  // Side silhouette of a horse head, facing +x
  const pts: Pt[] = [
    [-0.2, 0.24],
    [0.22, 0.24],
    [0.21, 0.32],
    [0.14, 0.44],
    [0.16, 0.5],
    [0.27, 0.57],
    [0.36, 0.62],
    [0.39, 0.67],
    [0.37, 0.73],
    [0.3, 0.77],
    [0.2, 0.82],
    [0.14, 0.88],
    [0.11, 0.97],
    [0.07, 0.99],
    [0.03, 0.92],
    [-0.04, 0.93],
    [-0.12, 0.88],
    [-0.19, 0.78],
    [-0.24, 0.62],
    [-0.25, 0.44],
    [-0.23, 0.3],
  ];
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * S, y * S)));
  const head = new THREE.ExtrudeGeometry(shape, {
    depth: 0.13 * S,
    bevelEnabled: true,
    bevelThickness: 0.05 * S,
    bevelSize: 0.045 * S,
    bevelSegments: 6,
    curveSegments: 24,
  });
  head.translate(0, 0, -0.065 * S);
  const eyes = [sphere(0.03, 0.17, 0.78, 0.1), sphere(0.03, 0.17, 0.78, -0.1)];
  return merge([foot, head, ...eyes]);
};

let cache: Record<PieceType, THREE.BufferGeometry> | null = null;
export const getPieceGeometries = () => {
  if (!cache) {
    cache = { p: pawn(), n: knight(), b: bishop(), r: rook(), q: queen(), k: king() };
  }
  return cache;
};

let materials: Record<Color, THREE.MeshPhysicalMaterial> | null = null;
export const getPieceMaterials = () => {
  if (!materials) {
    materials = {
      w: new THREE.MeshPhysicalMaterial({
        color: "#efe4cf",
        roughness: 0.3,
        metalness: 0,
        clearcoat: 0.9,
        clearcoatRoughness: 0.12,
        sheen: 0.3,
        sheenColor: new THREE.Color("#fff6e5"),
      }),
      b: new THREE.MeshPhysicalMaterial({
        color: "#121214",
        roughness: 0.22,
        metalness: 0.05,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
      }),
    };
  }
  return materials;
};
