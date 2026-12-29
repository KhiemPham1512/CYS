import type { IngredientId } from "../../recipes/ingredients";
import type { Size } from "../../recipes/types";
import type { CupLayers } from "../art/cupLayers";
import { INGREDIENT_COLOR } from "../art/palette";
import { CUP_FULL_MARK } from "../engine/types";

export const COUNTER_Y = 0.9;
export const CUP_STAND_Z = 0.3;
export const CUP_SIZE: Record<
  Size,
  { top: number; bottom: number; height: number }
> = {
  M: { top: 0.11, bottom: 0.077, height: 0.31 },
  L: { top: 0.122, bottom: 0.084, height: 0.38 },
};

export type TraySlot = {
  index: number;
  row: number;
  col: number;
  x: number;
  z: number;
};

export type BenchLayout = {
  counterY: number;
  trays: TraySlot[];
  sauceDrawer: {
    x: number;
    y: number;
    z: number;
    openRad: number;
    bottleLiftY: number;
  };
  iceBin: { x: number; y: number; z: number };
  shelf: { x: number; y: number; z: number; width: number };
  cupStacks: Record<Size, { x: number; y: number; z: number }>;
  cupSpot: { x: number; y: number; z: number };
  socola: { x: number; y: number; z: number };
  pitcher: { x: number; y: number; z: number; r: number; h: number };
  water: { x: number; y: number; z: number; r: number; h: number };
  cupRack: { x: number; y: number; z: number };
};

export type CupSegmentKind = "topping" | "liquid" | "ice" | "extra";

export type CupSegment = {
  y0: number;
  y1: number;
  color: string;
  kind: CupSegmentKind;
  item?: IngredientId;
};

const TRAY_STEP_X = 0.38;
const TRAY_STEP_Z = 0.24;

const EXTRA_RATIO = 0.05;
const LINER_RATIO = 0.015;

export function benchLayout(): BenchLayout {
  const trays: TraySlot[] = [];
  for (let index = 0; index < 9; index++) {
    const row = Math.floor(index / 3);
    const col = index % 3;
    trays.push({
      index,
      row,
      col,
      x: (col - 1) * TRAY_STEP_X,
      z: (row - 1) * TRAY_STEP_Z,
    });
  }

  return {
    counterY: COUNTER_Y,
    trays,
    sauceDrawer: {
      x: -1.05,
      y: COUNTER_Y,
      z: 0,
      openRad: 1.8,
      bottleLiftY: 0.18,
    },
    iceBin: { x: 1.05, y: COUNTER_Y, z: 0 },
    shelf: { x: 0, y: 1.35, z: -0.55, width: 2.4 },
    cupStacks: {
      M: { x: -0.98, y: 1.35, z: -0.55 },
      L: { x: -0.62, y: 1.35, z: -0.55 },
    },
    cupSpot: { x: -0.15, y: 1.365, z: -0.55 },
    socola: { x: 0.22, y: 1.35, z: -0.55 },
    pitcher: { x: 0.55, y: 1.35, z: -0.55, r: 0.065, h: 0.2 },
    water: { x: 0.9, y: 1.35, z: -0.55, r: 0.075, h: 0.3 },
    cupRack: { x: 0.98, y: COUNTER_Y, z: 0.38 },
  };
}

export const cupHeight = (size: Size): number => CUP_SIZE[size].height;

export function cupMeshLayers(layers: CupLayers, size: Size): CupSegment[] {
  const height = cupHeight(size);
  const fullMl = layers.fullMl > 0 ? layers.fullMl : CUP_FULL_MARK[size];
  const segments: CupSegment[] = [];
  let y = 0;

  const push = (
    dh: number,
    color: string,
    kind: CupSegmentKind,
    item?: IngredientId
  ) => {
    if (dh <= 0 || y >= height) return;
    const y1 = Math.min(height, y + dh);
    if (y1 <= y) return;
    segments.push({ y0: y, y1, color, kind, ...(item && { item }) });
    y = y1;
  };

  for (const t of layers.toppings) {
    push((t.ml / fullMl) * height, INGREDIENT_COLOR[t.item], "topping", t.item);
  }

  for (const l of layers.liquids) {
    push((l.ml / fullMl) * height, l.color, "liquid");
  }

  if (layers.iceMl > 0) {
    const iceTop = (Math.min(layers.iceMl, fullMl) / fullMl) * height;
    push(iceTop - y, INGREDIENT_COLOR.da, "ice");
  }

  for (const item of layers.extras) {
    const ratio = item === "tam_lot" ? LINER_RATIO : EXTRA_RATIO;
    push(ratio * height, INGREDIENT_COLOR[item], "extra");
  }

  return segments;
}
