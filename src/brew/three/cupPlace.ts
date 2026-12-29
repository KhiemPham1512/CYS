import { benchLayout, COUNTER_Y, CUP_SIZE, CUP_STAND_Z } from "./bench";
import { COLD_CUP_OFFSET_X } from "./cold";
import { PEARL_CUP, pearlWorld } from "./pearl";
import {
  BENCH_ZONE,
  cameraFor,
  COLD_ZONE,
  TEA_ZONE,
  ZONE_X,
  type CameraPose,
} from "./rig";
import { TEA_CUP_OFFSET_X, TEA_CUP_Z } from "./tea";

type Spot = readonly [x: number, y: number, z: number];
export type CupPlace = { x: number; y: number; z: number; scale: number };

function spotOf(zone: number, back: boolean): Spot {
  if (back) return pearlWorld(PEARL_CUP.x, COUNTER_Y, PEARL_CUP.z);
  if (zone === COLD_ZONE)
    return [ZONE_X[zone] + COLD_CUP_OFFSET_X, COUNTER_Y, CUP_STAND_Z];
  if (zone === TEA_ZONE)
    return [ZONE_X[zone] + TEA_CUP_OFFSET_X, COUNTER_Y, TEA_CUP_Z];
  const { x, y, z } = benchLayout().cupSpot;
  return [x, y, z];
}

function lens({ position: p, lookAt: l, fov }: CameraPose, spot: Spot) {
  const toward = [0, 1, 2].map((i) => l[i] - p[i]);
  const far = Math.hypot(...toward);
  const depth = toward.reduce((s, t, i) => s + (spot[i] - p[i]) * (t / far), 0);
  return {
    depth,
    rise: toward[1] / far,
    zoom: Math.tan((fov * Math.PI) / 360),
  };
}

export function cupPlace(
  aspect: number,
  zone: number,
  back: boolean
): CupPlace {
  const [x, y, z] = spotOf(zone, back);
  if (!back && zone === BENCH_ZONE) return { x, y, z, scale: 1 };
  const { height } = CUP_SIZE.L;
  const bench = lens(
    cameraFor(aspect, BENCH_ZONE, false),
    spotOf(BENCH_ZONE, false)
  );
  const here = lens(cameraFor(aspect, zone, back), [x, y, z]);
  const k = here.zoom / (bench.zoom * (bench.depth + bench.rise * height));
  return { x, y, z, scale: (k * here.depth) / (1 - k * here.rise * height) };
}
