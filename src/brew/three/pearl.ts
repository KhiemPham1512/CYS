import type { IngredientId } from "../../recipes/ingredients";
import { PEARL_Z } from "./rig";

export type PearlSlot = {
  item: IngredientId;
  shape: "pot" | "tray";
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
};

export type PearlLayout = {
  table: { width: number; depth: number };
  slots: PearlSlot[];
  ladles: { x: number; z: number; item: IngredientId }[];
};

const POT = { shape: "pot", w: 0.44, d: 0.42, h: 0.3 } as const;
const TRAY = { shape: "tray", w: 0.36, d: 0.3, h: 0.1 } as const;

export const PEARL_CUP = { x: 0.65, z: 0.22 };

export function pearlLayout(): PearlLayout {
  return {
    table: { width: 2.3, depth: 1.2 },
    slots: [
      { item: "tc_cu_nang", ...POT, x: -0.62, z: -0.32 },
      { item: "tc_duong_den", ...POT, x: 0.32, z: -0.32 },
      { item: "tc_khoai_mon", ...TRAY, x: -0.78, z: 0.2 },
      { item: "tc_ngu_sac", ...TRAY, x: -0.36, z: 0.2 },
      { item: "banh_vuong", ...TRAY, x: 0.06, z: 0.2 },
    ],
    ladles: [
      { x: -0.25, z: -0.34, item: "tc_cu_nang" },
      { x: -0.05, z: -0.34, item: "tc_duong_den" },
    ],
  };
}

export const pearlWorld = (
  x: number,
  y: number,
  z: number
): [number, number, number] => [-x, y, PEARL_Z - z];
