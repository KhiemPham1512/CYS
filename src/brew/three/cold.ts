import type { IngredientId } from "../../recipes/ingredients";
import type { ColdStation } from "./pick";
import { COUNTER_Y } from "./bench";

export const COLD_CUP_OFFSET_X = 0.65;

export type ColdShape =
  | "tray"
  | "cup"
  | "bowls"
  | "jar"
  | "squareBottle"
  | "bottle"
  | "milk"
  | "beaker"
  | "steel"
  | "iceCream";

export const COLD_SHAPE_SIZE: Record<
  ColdShape,
  { w: number; h: number; d: number }
> = {
  tray: { w: 0.22, h: 0.09, d: 0.26 },
  cup: { w: 0.14, h: 0.22, d: 0.14 },
  bowls: { w: 0.15, h: 0.18, d: 0.15 },
  jar: { w: 0.14, h: 0.17, d: 0.14 },
  squareBottle: { w: 0.11, h: 0.29, d: 0.11 },
  bottle: { w: 0.09, h: 0.28, d: 0.09 },
  milk: { w: 0.18, h: 0.28, d: 0.12 },
  beaker: { w: 0.18, h: 0.27, d: 0.18 },
  steel: { w: 0.17, h: 0.24, d: 0.13 },
  iceCream: { w: 0.24, h: 0.13, d: 0.18 },
};

export type ColdSlot = {
  item: IngredientId;
  station: ColdStation;
  shape: ColdShape;
  shelf: number;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  hit: { w: number; h: number; d: number };
};

export type ColdLayout = {
  fridge: {
    x: number;
    z: number;
    width: number;
    depth: number;
    height: number;
    plinth: number;
    shelfY: number[];
    innerTop: number;
    inner: { x0: number; x1: number; z0: number; z1: number };
    hinge: { x: number; z: number };
    doorOpenRad: number;
    door: { width: number; y0: number; y1: number; thickness: number };
  };
  freezer: {
    x: number;
    z: number;
    width: number;
    depth: number;
    height: number;
    floorY: number;
    wall: number;
    hingeZ: number;
    lidOpenRad: number;
    ledgeDepth: number;
  };
  items: ColdSlot[];
};

const FRIDGE_X = -4.0;
const SHELF_Y = [0.55, 0.9, 1.25];
const COL_OFFSET_X = [-0.56, -0.28, 0, 0.28, 0.56];
const CELL_W = 0.28;
const CELL_H = 0.33;
const CELL_D = 0.3;
const FRIDGE_ITEM_Z = -0.32;

const FREEZER_X = -2.875;
const FREEZER_Z = -0.05;
const FREEZER_FLOOR_Y = 0.7;

function makeSlot(
  item: IngredientId,
  station: ColdStation,
  shape: ColdShape,
  shelf: number,
  x: number,
  y: number,
  z: number,
  hitW: number,
  hitH = CELL_H
): ColdSlot {
  const { w, h, d } = COLD_SHAPE_SIZE[shape];
  const hit = { w: Math.max(w, hitW), h: Math.max(h, hitH), d: CELL_D };
  return { item, station, shape, shelf, x, y, z, w, h, d, hit };
}

function fridgeSlot(
  item: IngredientId,
  shape: ColdShape,
  shelf: number,
  xOffset: number
): ColdSlot {
  return makeSlot(
    item,
    "tu_lanh",
    shape,
    shelf,
    FRIDGE_X + xOffset,
    SHELF_Y[shelf]!,
    FRIDGE_ITEM_Z,
    CELL_W
  );
}

export function coldLayout(): ColdLayout {
  return {
    fridge: {
      x: FRIDGE_X,
      z: -0.4,
      width: 1.5,
      depth: 0.6,
      height: 1.85,
      plinth: 0.5,
      shelfY: [...SHELF_Y],
      innerTop: 1.6,
      inner: { x0: -4.71, x1: -3.29, z0: -0.66, z1: -0.12 },
      hinge: { x: -4.75, z: -0.1 },
      doorOpenRad: -1.75,
      door: { width: 1.5, y0: 0.52, y1: 1.63, thickness: 0.04 },
    },
    freezer: {
      x: FREEZER_X,
      z: FREEZER_Z,
      width: 0.65,
      depth: 1.0,
      height: COUNTER_Y,
      floorY: FREEZER_FLOOR_Y,
      wall: 0.04,
      hingeZ: -0.55,
      lidOpenRad: -1.75,
      ledgeDepth: 0.3,
    },
    items: [
      fridgeSlot("hat_sen", "tray", 0, COL_OFFSET_X[0]!),
      fridgeSlot("mut_nho", "tray", 0, COL_OFFSET_X[1]!),
      fridgeSlot("pudding_pho_mai", "tray", 0, COL_OFFSET_X[2]!),
      fridgeSlot("tep_cam", "tray", 0, COL_OFFSET_X[3]!),
      fridgeSlot("khoai_mon", "cup", 0, COL_OFFSET_X[4]!),

      fridgeSlot("pudding_suong_sao", "bowls", 1, COL_OFFSET_X[0]!),
      fridgeSlot("lat_chanh", "jar", 1, COL_OFFSET_X[1]!),
      fridgeSlot("sua_dac", "squareBottle", 1, COL_OFFSET_X[2]!),
      fridgeSlot("cot_nho", "bottle", 1, COL_OFFSET_X[3]!),
      fridgeSlot("kem_cheese", "steel", 1, COL_OFFSET_X[4]!),

      fridgeSlot("ca_phe", "beaker", 2, COL_OFFSET_X[0]!),
      fridgeSlot("sua_tuoi", "milk", 2, COL_OFFSET_X[1]!),
      fridgeSlot("chanh_day", "squareBottle", 2, COL_OFFSET_X[2]!),
      fridgeSlot("nuoc_cam", "squareBottle", 2, COL_OFFSET_X[3]!),

      makeSlot(
        "kem_vani",
        "tu_dong",
        "iceCream",
        -1,
        FREEZER_X,
        FREEZER_FLOOR_Y,
        -0.2,
        0.4,
        0.9 - FREEZER_FLOOR_Y
      ),
    ],
  };
}
