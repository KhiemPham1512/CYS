import { describe, expect, it } from "vitest";
import { benchLayout, COUNTER_Y, CUP_SIZE } from "./bench";
import { coldLayout } from "./cold";
import { cupPlace } from "./cupPlace";
import { cupModel, cupStackModel, STACK_COUNT } from "./cupShape";
import {
  BENCH_ZONE,
  cameraFor,
  COLD_ZONE,
  projectToScreen,
  TEA_ZONE,
} from "./rig";
import { teaLayout } from "./tea";

const SCENES = [
  [390, 209],
  [360, 165],
  [390, 420],
  [390, 560],
  [900, 500],
] as const;
const SPOTS = [
  ["Tủ lạnh", COLD_ZONE, false],
  ["Tủ trà", TEA_ZONE, false],
  ["Bàn trân châu", BENCH_ZONE, true],
] as const;

const mouthPx = (w: number, h: number, zone: number, back: boolean) => {
  const { x, y, z, scale } = cupPlace(w / h, zone, back);
  const pose = cameraFor(w / h, zone, back);
  const { top, height } = CUP_SIZE.L;
  const at = (side: number) =>
    projectToScreen([x + side * top * scale, y + height * scale, z], pose, w, h)
      .x;
  return Math.abs(at(1) - at(-1));
};
const box = (model: ReturnType<typeof cupModel>) => {
  const g = model[0].geometry;
  g.computeBoundingBox();
  return g.boundingBox!;
};

describe("cỡ ly", () => {
  it.each(["M", "L"] as const)(
    "ly %s đang pha to đúng bằng ly trong chồng",
    (size) => {
      const [one, stack] = [box(cupModel(size)), box(cupStackModel(size, 6))];
      expect(one.max.x).toBeCloseTo(stack.max.x, 5);
      expect(one.max.y).toBeCloseTo(CUP_SIZE[size].height, 5);
      expect(stack.max.y).toBeGreaterThan(one.max.y);
      expect(stack.max.y).toBeLessThan(one.max.y * 1.6);
    }
  );

  it.each(SCENES)("cảnh %i × %i: chồng ly không bị cắt đỉnh", (w, h) => {
    const pose = cameraFor(w / h, BENCH_ZONE, false);
    const { cupStacks, cupSpot } = benchLayout();
    for (const size of ["M", "L"] as const) {
      const { x, z } = cupStacks[size];
      const top = box(cupStackModel(size, STACK_COUNT[size])).max.y;
      const back = z - CUP_SIZE[size].top;
      const at = projectToScreen([x, cupSpot.y + top, back], pose, w, h);
      expect(at.y, size).toBeGreaterThanOrEqual(0);
    }
  });

  it("ở Bàn đá ly giữ cỡ thật để khớp chồng ly bên cạnh", () => {
    const spot = benchLayout().cupSpot;
    expect(cupPlace(1.8, BENCH_ZONE, false)).toEqual({ ...spot, scale: 1 });
  });

  it.each(SCENES)(
    "cảnh %i × %i: miệng ly rộng bằng nhau trên màn ở mọi khu",
    (w, h) => {
      const bench = mouthPx(w, h, BENCH_ZONE, false);
      for (const [name, zone, back] of SPOTS) {
        const ratio = mouthPx(w, h, zone, back) / bench;
        expect(ratio, name).toBeGreaterThan(0.97);
        expect(ratio, name).toBeLessThan(1.03);
      }
    }
  );

  it.each(SCENES)("cảnh %i × %i: ly đứng gọn trên chỗ đặt", (w, h) => {
    const cold = cupPlace(w / h, COLD_ZONE, false);
    const { freezer } = coldLayout();
    const foot = CUP_SIZE.L.bottom * cold.scale;
    const front = freezer.z + freezer.depth / 2;
    expect(cold.y).toBe(COUNTER_Y);
    expect(Math.abs(cold.x - freezer.x) + foot).toBeLessThan(freezer.width / 2);
    expect(cold.z + foot).toBeLessThan(front);
    expect(cold.z - foot).toBeGreaterThan(front - freezer.ledgeDepth);

    const tea = cupPlace(w / h, TEA_ZONE, false);
    const mouth = CUP_SIZE.L.top * tea.scale;
    const { chest, pitcher, sealer } = teaLayout();
    expect(tea.x - mouth).toBeGreaterThan(chest.x + chest.width / 2);
    expect(pitcher.z - pitcher.r).toBeGreaterThan(tea.z + mouth);
    expect(sealer.z + sealer.d / 2).toBeLessThan(tea.z - mouth + 0.02);
  });
});
