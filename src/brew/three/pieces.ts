import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { IngredientId } from "../../recipes/ingredients";
import { INGREDIENT_COLOR, TOPPING_PIECE, type Piece } from "../art/palette";
import type { CupSegment } from "./bench";
import { hash, roundedBox, slabGeometry } from "./look";

export type RadiusAt = (y: number) => number;
type Shape = Exclude<Piece, "paste">;

const FIVE_COLORS = ["#E86FA0", "#F2C14E", "#7DBE6A", "#5AA9D6", "#F4F0E6"];
export const pieceColor = (item: IngredientId, i: number) =>
  item === "tc_ngu_sac"
    ? FIVE_COLORS[i % FIVE_COLORS.length]
    : INGREDIENT_COLOR[item];

const REACH: Record<Shape, number> = {
  pearl: 0.0125,
  cube: 0.0135,
  tiny: 0.007,
  slice: 0.017,
  jelly: 0.022,
};
const RISE: Record<Shape, number> = {
  pearl: 0.0125,
  cube: 0.0118,
  tiny: 0.0055,
  slice: 0.007,
  jelly: 0.009,
};

const flat = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
const templates: Partial<Record<Shape | "ice", THREE.BufferGeometry>> = {};
function template(shape: Shape | "ice"): THREE.BufferGeometry {
  return (templates[shape] ??= flat(
    shape === "pearl"
      ? new THREE.SphereGeometry(0.0125, 7, 5)
      : shape === "cube"
        ? new THREE.BoxGeometry(0.017, 0.015, 0.017)
        : shape === "tiny"
          ? new THREE.OctahedronGeometry(0.0055)
          : shape === "slice"
            ? new THREE.TorusGeometry(0.012, 0.005, 5, 7, Math.PI).rotateX(
                -Math.PI / 2
              )
            : shape === "jelly"
              ? new THREE.SphereGeometry(0.022, 8, 6).scale(1, 0.4, 1)
              : new THREE.BoxGeometry(0.05, 0.05, 0.05)
  ));
}

class Builder {
  private position: number[] = [];
  private normal: number[] = [];
  private color: number[] = [];
  private tint = new THREE.Color();
  private at = new THREE.Matrix4();
  private turn = new THREE.Quaternion();
  private point = new THREE.Vector3();

  add(
    g: THREE.BufferGeometry,
    color: THREE.ColorRepresentation,
    shade = 1,
    move: readonly [number, number, number] = [0, 0, 0],
    spin: readonly [number, number, number] = [0, 0, 0],
    scale = 1
  ) {
    this.tint.set(color).multiplyScalar(shade);
    this.turn.setFromEuler(new THREE.Euler(...spin));
    this.at.compose(
      new THREE.Vector3(...move),
      this.turn,
      new THREE.Vector3(scale, scale, scale)
    );
    const p = g.getAttribute("position");
    const n = g.getAttribute("normal");
    for (let i = 0; i < p.count; i++) {
      this.point.fromBufferAttribute(p, i).applyMatrix4(this.at);
      this.position.push(this.point.x, this.point.y, this.point.z);
      this.point.fromBufferAttribute(n, i).applyQuaternion(this.turn);
      this.normal.push(this.point.x, this.point.y, this.point.z);
      this.color.push(this.tint.r, this.tint.g, this.tint.b);
    }
  }

  done() {
    const g = new THREE.BufferGeometry();
    for (const [name, list] of [
      ["position", this.position],
      ["normal", this.normal],
      ["color", this.color],
    ] as const)
      g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
    return g;
  }
}

const cache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, make: () => THREE.BufferGeometry) {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make()));
  return g;
}

const shadeAt = (i: number) => 0.86 + hash(i, 7) * 0.24;
const spinAt = (shape: Shape, i: number): [number, number, number] =>
  shape === "cube"
    ? [hash(i, 1) * 0.5 - 0.25, hash(i, 2) * 3, hash(i, 3) * 0.5 - 0.25]
    : [0, hash(i, 2) * 6.28, 0];

function grid(
  w: number,
  d: number,
  reach: number,
  put: (x: number, z: number, i: number) => void
) {
  const step = reach * 1.75;
  const cols = Math.max(1, Math.floor((w - reach * 2) / step) + 1);
  const rows = Math.max(1, Math.floor((d - reach * 2) / step) + 1);
  const [hx, hz] = [w / 2 - reach, d / 2 - reach];
  let i = 0;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++, i++) {
      const x = (c - (cols - 1) / 2) * step + (r % 2 ? 0.25 : -0.25) * step;
      const z = (r - (rows - 1) / 2) * step;
      const jitter = (k: number) => (hash(i, k) - 0.5) * reach * 0.6;
      put(
        THREE.MathUtils.clamp(x + jitter(4), -hx, hx),
        THREE.MathUtils.clamp(z + jitter(5), -hz, hz),
        i
      );
    }
}

function pasteSurface(w: number, d: number) {
  const g = new THREE.PlaneGeometry(w, d, 14, 8).rotateX(-Math.PI / 2);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    p.setY(i, 0.012 + Math.sin(x * 62 + z * 25) * Math.cos(z * 58) * 0.006);
  }
  g.computeVertexNormals();
  return flat(g);
}

export function toppingGeometry(
  item: IngredientId,
  w: number,
  d: number,
  round = false
) {
  return cached(`khay-${item}-${w}-${d}-${round}`, () => {
    const b = new Builder();
    const piece = TOPPING_PIECE[item] ?? "paste";
    if (piece === "paste") {
      b.add(pasteSurface(w, d), INGREDIENT_COLOR[item]);
      return b.done();
    }
    const floor = round
      ? new THREE.CircleGeometry(w / 2, 24)
      : new THREE.PlaneGeometry(w, d);
    const bed = flat(floor.rotateX(-Math.PI / 2));
    b.add(bed, INGREDIENT_COLOR[item], 0.72, [0, 0.004, 0]);
    grid(w, d, REACH[piece], (x, z, i) => {
      if (round && Math.hypot(x, z) > w / 2 - REACH[piece]) return;
      const y = 0.002 + RISE[piece] * (0.62 + hash(i, 6) * 0.35);
      const spin = spinAt(piece, i);
      b.add(template(piece), pieceColor(item, i), shadeAt(i), [x, y, z], spin);
    });
    return b.done();
  });
}

function filling(y0: number, y1: number, radiusAt: RadiusAt, inset: number) {
  const h = y1 - y0;
  return flat(
    new THREE.CylinderGeometry(
      radiusAt(y1) - inset,
      radiusAt(y0) - inset,
      h,
      20
    ).translate(0, y0 + h / 2, 0)
  );
}

export function cupToppingGeometry(
  item: IngredientId,
  y0: number,
  y1: number,
  radiusAt: RadiusAt
) {
  const b = new Builder();
  const piece = TOPPING_PIECE[item] ?? "paste";
  if (piece === "paste") {
    b.add(filling(y0, y1, radiusAt, 0), INGREDIENT_COLOR[item]);
    return b.done();
  }
  const [reach, rise] = [REACH[piece], RISE[piece]];
  b.add(filling(y0, y1, radiusAt, reach * 0.8), INGREDIENT_COLOR[item], 0.72);
  const layers = Math.max(1, Math.round((y1 - y0) / (rise * 1.8)));
  let i = 0;
  for (let l = 0; l < layers; l++) {
    const y = Math.max(y0 + rise, y1 - rise * (0.6 + l * 1.8));
    const outer = radiusAt(y - rise) - reach;
    const rings = l === 0 ? Math.floor(outer / (reach * 2)) + 1 : 1;
    for (let k = 0; k < rings; k++) {
      const r = outer - k * reach * 2;
      const n = Math.max(1, Math.floor((Math.PI * 2 * r) / (reach * 2)));
      for (let q = 0; q < n; q++, i++) {
        const a = ((q + (l % 2) / 2 + hash(i, 8) * 0.3) / n) * Math.PI * 2;
        b.add(
          template(piece),
          pieceColor(item, i),
          shadeAt(i),
          [Math.cos(a) * r, y, Math.sin(a) * r],
          spinAt(piece, i)
        );
      }
    }
  }
  return b.done();
}

const ICE_REACH = 0.044;
const ICE_SPIN = 0.5;
const iceSpin = (i: number): [number, number, number] => [
  (hash(i, 1) - 0.5) * ICE_SPIN,
  hash(i, 2) * 3,
  (hash(i, 3) - 0.5) * ICE_SPIN,
];

export function cupIceGeometry(y0: number, y1: number, radiusAt: RadiusAt) {
  const b = new Builder();
  const scale = Math.min(1, (y1 - y0) / 0.07 + 0.2);
  const [reach, rise] = [ICE_REACH * scale, 0.036 * scale];
  const layers = Math.max(1, Math.round((y1 - y0) / (rise * 1.5)));
  let i = 0;
  for (let l = 0; l < layers; l++) {
    const low = y0 + rise;
    const y =
      low + ((Math.max(low, y1 - rise * 0.5) - low) * (l + 0.5)) / layers;
    const r = Math.max(0, radiusAt(y - rise) - reach);
    for (let q = 0; q < 5; q++, i++) {
      const a = ((q + l * 0.5 + hash(i, 8) * 0.3) / 5) * Math.PI * 2;
      b.add(
        template("ice"),
        INGREDIENT_COLOR.da,
        shadeAt(i),
        [Math.cos(a) * r, y, Math.sin(a) * r],
        iceSpin(i),
        scale
      );
    }
  }
  return b.done();
}

export function iceGeometry(w: number, d: number) {
  return cached(`da-${w}-${d}`, () => {
    const b = new Builder();
    const bed = flat(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2));
    b.add(bed, "#9CC3D6", 1, [0, 0.004, 0]);
    grid(w, d, 0.033, (x, z, i) =>
      b.add(
        template("ice"),
        INGREDIENT_COLOR.da,
        shadeAt(i),
        [x, 0.01 + hash(i, 6) * 0.008, z],
        iceSpin(i),
        0.85
      )
    );
    return b.done();
  });
}

export type LiquidBand = { y0: number; y1: number; color: string };

export function liquidGeometry(
  bands: readonly LiquidBand[],
  radiusAt: RadiusAt
) {
  const rings: { y: number; color: THREE.Color }[] = [];
  bands.forEach((band, i) => {
    const soft = Math.min(0.04, (band.y1 - band.y0) * 0.4);
    const own = new THREE.Color(band.color);
    const next = bands[i + 1];
    if (i === 0)
      rings.push({ y: band.y0, color: own.clone().multiplyScalar(0.82) });
    rings.push({ y: band.y0 + soft, color: own });
    rings.push({ y: band.y1 - soft, color: own });
    rings.push({
      y: band.y1,
      color: next ? own.clone().lerp(new THREE.Color(next.color), 0.5) : own,
    });
  });
  const top = rings[rings.length - 1];
  const g = new THREE.LatheGeometry(
    [
      ...rings.map((r) => new THREE.Vector2(radiusAt(r.y), r.y)),
      new THREE.Vector2(radiusAt(top.y), top.y),
      new THREE.Vector2(0, top.y),
    ],
    24
  );
  const surface = top.color.clone().lerp(new THREE.Color("#FFFFFF"), 0.12);
  const colors = [...rings.map((r) => r.color), surface, surface];
  const count = g.getAttribute("position").count;
  const list = new Float32Array(count * 3);
  for (let i = 0; i < count; i++)
    colors[i % colors.length].toArray(list, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(list, 3));
  return g;
}

const PAN_WALL = 0.014;
const PAN_DEEP = 0.026;

export function panGeometry(w: number, h: number, d: number) {
  return cached(`long-${w}-${h}-${d}`, () => {
    const at = (inset: number) => ({
      x0: inset - w / 2,
      x1: w / 2 - inset,
      z0: inset - d / 2,
      z1: d / 2 - inset,
    });
    const rim = slabGeometry(at(0), PAN_DEEP, at(PAN_WALL), 0.003).translate(
      0,
      -PAN_DEEP,
      0
    );
    const bodyH = h - PAN_DEEP;
    const body = roundedBox([w, bodyH, d])
      .clone()
      .translate(0, -PAN_DEEP - bodyH / 2, 0);
    return mergeGeometries([flat(rim), flat(body)]);
  });
}
export const PAN_FLOOR = -PAN_DEEP;

export const iceBinWalls = () =>
  cached("thung-da", () => {
    const at = (r: number) => ({ x0: -r, x1: r, z0: -r, z1: r });
    const walls = slabGeometry(at(0.21), 0.1, at(0.18), 0.008);
    const floor = new THREE.BoxGeometry(0.4, 0.05, 0.4).translate(0, 0.025, 0);
    return mergeGeometries([flat(walls), flat(floor)]);
  });

const FLOAT_DEEP = 0.045;
const FLOAT_OVER = 0.012;

export function cupContents(
  segments: CupSegment[],
  cup: { bottom: number; top: number; height: number },
  hasIce: boolean
) {
  const radiusAt = (y: number) =>
    (cup.bottom + (cup.top - cup.bottom) * (y / cup.height)) * 0.95;
  const liquids = segments.filter((g) => g.kind === "liquid");
  const solids = segments
    .filter((g) => g.kind !== "liquid")
    .map((g, i) => ({
      key: `${g.kind}-${i}`,
      ice: g.kind === "ice",
      geometry:
        g.kind === "ice"
          ? cupIceGeometry(g.y0, g.y1, radiusAt)
          : g.item
            ? cupToppingGeometry(g.item, g.y0, g.y1, radiusAt)
            : liquidGeometry([g], radiusAt),
    }));
  if (!liquids.length) return solids;
  const contents = [
    { key: "nuoc", ice: false, geometry: liquidGeometry(liquids, radiusAt) },
    ...solids,
  ];
  if (hasIce && !solids.some((g) => g.ice)) {
    const { y0, y1 } = liquids[liquids.length - 1];
    const geometry = cupIceGeometry(
      Math.max(y0, y1 - FLOAT_DEEP),
      y1 + FLOAT_OVER,
      radiusAt
    );
    geometry.computeBoundingBox();
    const over = geometry.boundingBox!.max.y - cup.height;
    if (over > 0) geometry.translate(0, -over, 0);
    contents.push({ key: "da-noi", ice: true, geometry });
  }
  return contents;
}
