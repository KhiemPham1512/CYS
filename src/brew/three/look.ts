import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { COUNTER_Y, type BenchLayout } from "./bench";
import type { ColdLayout } from "./cold";
import type { PearlLayout } from "./pearl";
import type { TeaLayout } from "./tea";

export type Pixels = { data: Uint8Array; width: number; height: number };
type Rgb = readonly [number, number, number];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const hash = (x: number, y: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

function paint(
  width: number,
  height: number,
  at: (x: number, y: number) => readonly number[]
): Pixels {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [r, g, b, a = 255] = at(x, y);
      data.set([r, g, b, a], (y * width + x) * 4);
    }
  return { data, width, height };
}

const SHADOW_CELL = 64;

export function shadowPixels(): Pixels {
  const edge = (v: number) => Math.abs((2 * v) / (SHADOW_CELL - 1) - 1);
  return paint(SHADOW_CELL * 2, SHADOW_CELL, (px, py) => {
    const x = edge(px % SHADOW_CELL);
    const y = edge(py);
    const round = px < SHADOW_CELL;
    const far = round
      ? Math.hypot(x, y)
      : Math.hypot(Math.max(0, x - 0.55), Math.max(0, y - 0.55)) / 0.45;
    const alpha = 1 - smooth(round ? 0.45 : 0, 1, far);
    return [52, 44, 42, Math.round(alpha * 255)];
  });
}

const BRICK_W = 64;
const BRICK_H = 32;
const BRICK: Rgb = [200, 228, 218];
const JOINT: Rgb = [238, 245, 241];

export function brickPixels(): Pixels {
  return paint(BRICK_W * 2, BRICK_H * 2, (px, py) => {
    const row = Math.floor(py / BRICK_H);
    const sx = (px + row * (BRICK_W / 2)) % (BRICK_W * 2);
    const x = sx % BRICK_W;
    const y = py % BRICK_H;
    if (x < 2 || y < 2) return JOINT;
    const shade = (hash(Math.floor(sx / BRICK_W), row) - 0.5) * 8;
    const bevel = y > BRICK_H - 4 ? 10 : y < 5 ? -12 : 0;
    return BRICK.map((v) => Math.min(255, Math.round(v + shade + bevel)));
  });
}

export function stonePixels(): Pixels {
  return paint(128, 128, (x, y) => {
    const chip = hash(x >> 1, y >> 1);
    const v = 244 + (hash(x, y) - 0.5) * 8 - (chip > 0.955 ? 24 : 0);
    return [v, v - 3, v - 8].map(Math.round);
  });
}

export function roomPixels(): Pixels {
  const [width, height] = [128, 64];
  const floor: Rgb = [118, 106, 98];
  const wall: Rgb = [150, 142, 136];
  const ceiling: Rgb = [176, 174, 178];
  return paint(width, height, (x, y) => {
    const v = y / (height - 1);
    const u = x / width;
    const pane = Math.abs(((u * 3 + 0.2) % 1) - 0.5) < 0.13;
    if (pane && v > 0.46 && v < 0.66) return [250, 252, 255];
    const strip = Math.abs(((u * 4) % 1) - 0.5) < 0.3;
    if (strip && v > 0.7 && v < 0.82) return [255, 252, 244];
    const low = smooth(0.42, 0.52, v);
    const high = smooth(0.6, 0.95, v);
    return wall.map((w, i) =>
      Math.round(
        (floor[i] * (1 - low) + w * low) * (1 - high) + ceiling[i] * high
      )
    );
  });
}

function toTexture(p: Pixels, repeat = false): THREE.DataTexture {
  const t = new THREE.DataTexture(p.data, p.width, p.height);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
  }
  t.needsUpdate = true;
  return t;
}

const once = <T>(make: () => T) => {
  let value: T | undefined;
  return () => (value ??= make());
};

export const shadowTexture = once(() => toTexture(shadowPixels()));
export const brickTexture = once(() => toTexture(brickPixels(), true));
export const stoneTexture = once(() => {
  const t = toTexture(stonePixels(), true);
  t.repeat.set(2.5, 2.5);
  return t;
});
export const roomTexture = once(() => {
  const t = toTexture(roomPixels());
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
});

export type ShadowSpot = {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  round?: boolean;
};

export function shadowGeometry(spots: readonly ShadowSpot[]) {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  spots.forEach(({ x, y, z, w, d, round }, i) => {
    const u0 = round ? 0 : 0.5;
    for (const [sx, sz] of [
      [-0.5, 0.5],
      [0.5, 0.5],
      [0.5, -0.5],
      [-0.5, -0.5],
    ]) {
      position.push(x + sx * w, y, z + sz * d);
      normal.push(0, 1, 0);
      uv.push(u0 + (sx + 0.5) * 0.5, sz + 0.5);
    }
    const n = i * 4;
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

const GAP = 0.004;
const disc = (
  at: { x: number; z: number },
  y: number,
  r: number
): ShadowSpot => ({
  x: at.x,
  y: y + GAP,
  z: at.z + r * 0.12,
  w: r * 3.4,
  d: r * 3.2,
  round: true,
});
const slab = (
  at: { x: number; z: number },
  y: number,
  w: number,
  d: number
): ShadowSpot => ({ x: at.x, y: y + GAP, z: at.z, w: w * 1.35, d: d * 1.35 });

export function benchShadows(l: BenchLayout): ShadowSpot[] {
  const board = l.shelf.y + 0.015;
  const { sauceDrawer: s, cupRack: r } = l;
  return [
    disc(l.cupStacks.M, board, 0.07),
    disc(l.cupStacks.L, board, 0.08),
    disc(l.socola, board, 0.05),
    disc(l.pitcher, board, 0.07),
    disc(l.water, board, 0.08),
    slab(l.shelf, COUNTER_Y, l.shelf.width * 0.8, 0.3),
    slab(l.iceBin, COUNTER_Y, 0.44, 0.44),
    slab({ x: s.x, z: 0.05 }, COUNTER_Y, 0.58, 0.58),
    slab(r, COUNTER_Y, 0.34, 0.13),
  ];
}

export function coldShadows(l: ColdLayout): ShadowSpot[] {
  return [
    ...l.items
      .filter((i) => i.station === "tu_lanh")
      .map((i) => slab(i, i.y, i.w, i.d)),
    slab(l.fridge, 0, l.fridge.width, l.fridge.depth),
    slab(l.freezer, 0, l.freezer.width, l.freezer.depth),
  ];
}

export function teaShadows(l: TeaLayout): ShadowSpot[] {
  return [
    slab(l.sealer, COUNTER_Y, l.sealer.w, l.sealer.d),
    disc(l.pitcher, COUNTER_Y, l.pitcher.r),
    slab(l.chest, 0, l.chest.width, l.chest.depth),
    slab(l.counter, 0, l.counter.width, l.counter.depth),
  ];
}

export function pearlShadows(l: PearlLayout): ShadowSpot[] {
  return [
    ...l.slots.map((s) =>
      s.shape === "pot"
        ? { ...disc(s, COUNTER_Y, 0.17), z: s.z }
        : slab(s, COUNTER_Y, s.w * 0.92, s.d * 0.92)
    ),
    ...l.ladles.map((s) => disc(s, COUNTER_Y, 0.07)),
    { x: 0, y: GAP, z: 0, w: l.table.width * 1.2, d: l.table.depth * 1.3 },
  ];
}

const boxes = new Map<string, RoundedBoxGeometry>();

export function roundedBox([w, h, d]: readonly [number, number, number]) {
  const r = Math.min(0.014, Math.min(w, h, d) * 0.3);
  const key = [w, h, d].join();
  let g = boxes.get(key);
  if (!g) boxes.set(key, (g = new RoundedBoxGeometry(w, h, d, 2, r)));
  return g;
}

export type Rect = { x0: number; x1: number; z0: number; z1: number };

export function slabGeometry(
  outer: Rect,
  thick: number,
  hole?: Rect,
  bevel = 0.012
) {
  const corners = (r: Rect, inset: number) => [
    new THREE.Vector2(r.x0 + inset, -r.z1 + inset),
    new THREE.Vector2(r.x1 - inset, -r.z1 + inset),
    new THREE.Vector2(r.x1 - inset, -r.z0 - inset),
    new THREE.Vector2(r.x0 + inset, -r.z0 - inset),
  ];
  const shape = new THREE.Shape(corners(outer, bevel));
  if (hole) shape.holes.push(new THREE.Path(corners(hole, -bevel)));
  return new THREE.ExtrudeGeometry(shape, {
    depth: thick - bevel * 2,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  })
    .rotateX(-Math.PI / 2)
    .translate(0, bevel, 0);
}

export function cupShell(
  rTop: number,
  rBottom: number,
  h: number,
  segments = 24
) {
  const lip = rTop * 0.045;
  const profile = [
    [rBottom, 0],
    [rTop, h - lip * 2],
    [rTop + lip, h - lip * 1.6],
    [rTop + lip * 1.2, h - lip * 0.6],
    [rTop + lip * 0.5, h],
    [rTop - lip * 0.3, h - lip * 0.6],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(profile, segments);
}

export function cupStackGeometry(
  rTop: number,
  rBottom: number,
  h: number,
  step: number,
  count: number
) {
  return mergeGeometries(
    Array.from({ length: count }, (_, i) =>
      cupShell(rTop, rBottom, h, 16).translate(0, i * step, 0)
    )
  );
}

export const CLEAR_LOOK = {
  color: "#EDF6FA",
  metalness: 0,
  roughness: 0.08,
  transparent: true,
  opacity: 0.38,
  depthWrite: false,
  side: THREE.DoubleSide,
} as const;
export const STEEL_LOOK = { metalness: 0.85, roughness: 0.3 } as const;
export const THIN_STEEL_LOOK = { metalness: 0.3, roughness: 0.35 } as const;
export const WET_LOOK = { metalness: 0, roughness: 0.28 } as const;
export const PLASTIC_LOOK = { metalness: 0, roughness: 0.22 } as const;
