import * as THREE from "three";
import { INGREDIENT_COLOR, TOPPING_PIECE } from "../art/palette";
import type { IngredientId } from "../../recipes/ingredients";
import { modelOf, type Kit, type Vec } from "./kit";
import { pieceColor } from "./pieces";

export const STEEL = "#B7BEC4";
export const STEEL_BRIGHT = "#D5DADE";
export const STEEL_DARK = "#7F878E";
const FROST = "#EEF3F4";
export const FROST_EDGE = "#FFFFFF";
export const WHITE = "#F6F7F7";
export const BLACK = "#22262A";
export const INK = "#33406B";

const LABEL_SPOTS: Record<string, { reach: number; put: number }> = {
  pearl: { reach: 0.011, put: 7 },
  cube: { reach: 0.011, put: 7 },
  tiny: { reach: 0.005, put: 26 },
  slice: { reach: 0.015, put: 5 },
  jelly: { reach: 0.018, put: 4 },
};

export function label(
  k: Kit,
  item: IngredientId,
  [x, y, z]: Vec,
  w: number,
  d: number
) {
  k.box("solid", INK, [w + 0.008, 0.002, d + 0.008], [x, y, z]);
  k.box("solid", "#FFFFFF", [w, 0.003, d], [x, y, z]);
  const piece = TOPPING_PIECE[item] ?? "paste";
  const top = y + 0.002;
  if (piece === "paste")
    return k.box(
      "solid",
      INGREDIENT_COLOR[item],
      [w - 0.03, 0.002, d - 0.02],
      [x, top, z]
    );
  const { reach, put } = LABEL_SPOTS[piece];
  const rows = piece === "tiny" ? 2 : 1;
  const cols = Math.ceil(put / rows);
  const step = (w - reach * 2 - 0.012) / Math.max(1, cols - 1);
  for (let i = 0; i < put; i++) {
    const at = (up: number): Vec => [
      x + ((i % cols) - (cols - 1) / 2) * step,
      top + up,
      z + (rows > 1 ? (Math.floor(i / cols) - 0.5) * d * 0.4 : 0),
    ];
    const shape = (size: number) =>
      piece === "cube"
        ? new THREE.BoxGeometry(size * 1.8, 0.002, size * 1.8)
        : piece === "slice"
          ? new THREE.TorusGeometry(
              reach * 0.66,
              size * 0.36,
              4,
              7,
              Math.PI
            ).rotateX(-Math.PI / 2)
          : new THREE.CylinderGeometry(size, size, 0.002, 10);
    k.add("solid", "#5B6480", shape(reach * 1.22), at(0));
    k.add("solid", pieceColor(item, i), shape(reach), at(0.0015));
  }
  return k;
}

export const panLid = (item: IngredientId, w: number, d: number, at: Vec) => [
  ...modelOf(`nap-inox-${w}-${d}-${at}`, (k) => bareLid(k, w, d, at)),
  ...modelOf(`nhan-${item}-${w}-${d}-${at}`, (k) =>
    label(k, item, [at[0], at[1] + 0.019, at[2] + d * 0.29], w * 0.7, d * 0.23)
  ),
];

function bareLid(k: Kit, w: number, d: number, [x, y, z]: Vec) {
  const dishZ = z - d * 0.16;
  const [rx, rz] = [w * 0.24, d * 0.27];
  const oval = (g: THREE.BufferGeometry) => g.scale(1, 1, rz / rx);
  k.plate("steel", STEEL, [w, 0.01, d], [x, y, z], 0.024);
  k.plate(
    "steel",
    STEEL_BRIGHT,
    [w * 0.88, 0.006, d * 0.86],
    [x, y + 0.009, z]
  );
  k.plate("steel", STEEL, [w * 0.82, 0.003, d * 0.78], [x, y + 0.014, z]);
  k.add(
    "steel",
    STEEL_BRIGHT,
    oval(new THREE.TorusGeometry(rx, 0.005, 6, 24).rotateX(Math.PI / 2)),
    [x, y + 0.017, dishZ]
  );
  k.add(
    "steel",
    STEEL_DARK,
    oval(new THREE.CylinderGeometry(rx, rx, 0.002, 24)),
    [x, y + 0.0175, dishZ]
  );
  k.add(
    "steel",
    "#6F777E",
    oval(new THREE.CylinderGeometry(rx * 0.68, rx * 0.68, 0.002, 20)),
    [x, y + 0.0185, dishZ + rz * 0.08]
  );
  k.soft("steel", STEEL_BRIGHT, [rx * 2.06, 0.01, 0.017], [x, y + 0.03, dishZ]);
  for (const side of [-1, 1])
    k.tube("steel", STEEL, 0.008, 0.008, 0.02, [
      x + side * rx * 0.94,
      y + 0.012,
      dishZ,
    ]);
  return k;
}

export const ladleModel = () =>
  modelOf("va", (k) =>
    k
      .tube("steel", STEEL_BRIGHT, 0.03, 0.022, 0.016, [-0.06, -0.012, 0.015])
      .tube("solid", "#3B4147", 0.024, 0.024, 0.002, [-0.06, 0.004, 0.015])
      .box(
        "steel",
        STEEL_BRIGHT,
        [0.22, 0.004, 0.013],
        [0.052, 0.042, 0.052],
        [0, -0.32, 0.38]
      )
  );

type Beaker = {
  r: number;
  h: number;
  at?: Vec;
  flip?: boolean;
  taper?: number;
  marks?: string;
  handle?: number;
};

export function beaker(
  k: Kit,
  {
    r,
    h,
    at = [0, 0, 0],
    flip = false,
    taper = 0.84,
    marks = "#7C6F9C",
    handle = 0,
  }: Beaker
) {
  const [x, y, z] = at;
  const foot = r * taper;
  const [low, high] = flip ? [r, foot] : [foot, r];
  const up = (v: number) => y + (flip ? h - v : v);
  k.tube("frost", FROST, high, low, h, at, { open: true });
  k.tube("frost", FROST_EDGE, foot, foot, 0.004, [x, up(0.002), z]);
  k.ring("frost", FROST_EDGE, r, r * 0.05, [x, up(h), z]);
  k.ring("frost", FROST_EDGE, foot, r * 0.04, [x, up(0.003), z]);
  const [hx, hz] = [Math.cos(handle), -Math.sin(handle)];
  k.add(
    "frost",
    FROST_EDGE,
    new THREE.TorusGeometry(h * 0.28, r * 0.1, 5, 12, Math.PI)
      .rotateZ(-Math.PI / 2)
      .scale(0.72, 1, 1.5),
    [x + hx * r * 0.88, up(h * 0.56), z + hz * r * 0.88],
    [0, handle, 0]
  );
  for (let i = 1; i <= 5; i++) {
    const v = (h * i) / 6.5;
    const wall = foot + (r - foot) * (v / h);
    const long = i % 2 ? 0.3 : 0.5;
    const arc = new THREE.TorusGeometry(wall * 1.01, 0.0016, 3, 6, long);
    k.add(
      "solid",
      marks,
      arc.rotateX(Math.PI / 2),
      [x, up(v), z],
      [0, -Math.PI / 2 - 0.5, 0]
    );
  }
  return k;
}

export const beakerModel = (r: number, h: number) =>
  modelOf(`ca-${r}-${h}`, (k) => beaker(k, { r, h }));

export function squeezeBottle(
  k: Kit,
  color: string,
  w: number,
  h: number,
  level = 0.72
) {
  const body = h * 0.74;
  const filled = body * level;
  k.soft("solid", color, [w * 0.97, filled, w * 0.97], [0, filled / 2, 0]);
  k.soft(
    "solid",
    "#F1F1EC",
    [w, body - filled + 0.004, w],
    [0, filled + (body - filled) / 2, 0]
  );
  k.add(
    "solid",
    "#F1F1EC",
    new THREE.CylinderGeometry(w * 0.42, w * 0.66, h * 0.05, 4, 1).rotateY(
      Math.PI / 4
    ),
    [0, body + h * 0.02, 0]
  );
  k.tube("solid", WHITE, w * 0.36, w * 0.36, h * 0.09, [0, body + h * 0.03, 0]);
  k.tube("solid", "#E9ECEA", w * 0.1, w * 0.28, h * 0.1, [
    0,
    body + h * 0.12,
    0,
  ]);
  k.tube("solid", WHITE, w * 0.12, w * 0.12, h * 0.05, [0, h * 0.95, 0]);
  k.ring(
    "solid",
    WHITE,
    h * 0.075,
    w * 0.03,
    [w * 0.26, h * 0.9, 0],
    [0, 0, -Math.PI / 2],
    Math.PI
  );
  return k.box(
    "solid",
    "#FFFFFF",
    [w * 0.6, h * 0.1, 0.002],
    [0, body * 0.55, w / 2 + 0.001]
  );
}

export function frame(
  k: Kit,
  look: "steel" | "solid",
  color: string,
  [w, h, d]: Vec,
  t: number,
  at: Vec,
  r = 0.012
) {
  return k.plate(look, color, [w, h, d], at, r, [
    { x: 0, z: 0, w: w - t * 2, d: d - t * 2, r },
  ]);
}

export function well(
  k: Kit,
  look: "steel" | "solid",
  color: string,
  [w, h, d]: Vec,
  [x, top, z]: Vec,
  floor = color
) {
  const y = top - h / 2;
  const t = 0.012;
  for (const side of [-1, 1]) {
    k.box(look, color, [t, h, d], [x + (side * (w + t)) / 2, y, z]);
    k.box(look, color, [w + t * 2, h, t], [x, y, z + (side * (d + t)) / 2]);
  }
  return k.box(look, floor, [w, 0.01, d], [x, top - h, z]);
}
