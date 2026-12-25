import type { GameAction, GameState } from "../engine/types";
import { partAction, selectedCup } from "./zones/logic";

export type SwipeItem = "kem_vani" | "khoai_mon";
export type ZoomItem = SwipeItem | "kem_cheese";
export type Scoops = 0 | 0.5 | 1;
export type Point = { x: number; y: number };
export type Box = Point & { w: number; h: number };

export const CHEESE_MAX = 100;

const SWIPE_MIN = 0.2;
const SWIPE_LONG = 0.55;
const CUP_PAD = 30;

export function swipeScoops(
  item: SwipeItem,
  acrossShare: number,
  upShare: number
): Scoops {
  if (item === "kem_vani")
    return Math.hypot(acrossShare, upShare) < SWIPE_MIN ? 0 : 1;
  const across = Math.abs(acrossShare);
  if (across < SWIPE_MIN) return 0;
  return across < SWIPE_LONG ? 0.5 : 1;
}

export const inside = (p: Point, b: Box, pad = 0) =>
  p.x > b.x - pad &&
  p.x < b.x + b.w + pad &&
  p.y > b.y - pad &&
  p.y < b.y + b.h + pad;

export function dropSpot(p: Point, cup: Box, tub: Box): "cup" | "tub" | "out" {
  if (inside(p, tub)) return "tub";
  return inside(p, cup, CUP_PAD) ? "cup" : "out";
}

export const swipeAction = (
  s: GameState,
  item: SwipeItem,
  scoops: number
): GameAction => partAction(s, item, scoops);

export function cheeseStart(s: GameState): number {
  const part = selectedCup(s)?.part;
  return part?.item === "kem_cheese" && part.amount && "n" in part.amount
    ? part.amount.n
    : 0;
}

export function cheeseAction(
  from: number,
  level: number
): GameAction | undefined {
  const n = Math.round(level) - from;
  if (n <= 0) return undefined;
  return {
    type: "add",
    item: "kem_cheese",
    amount: { n, unit: "g" },
    part: true,
  };
}
