import type { Size } from "../../recipes/types";
import { CUP_SIZE } from "./bench";
import { modelOf } from "./kit";

const CUP_PLASTIC = "#EDF6FA";
const NESTED = 0.055;

export const STACK_COUNT: Record<Size, number> = { M: 14, L: 9 };

const cupStep = (size: Size) => CUP_SIZE[size].height * NESTED;

function profile(size: Size) {
  const { top, bottom, height: h } = CUP_SIZE[size];
  const lip = top * 0.045;
  return [
    [0, h * 0.02],
    [bottom * 0.84, h * 0.02],
    [bottom * 0.88, 0],
    [bottom * 0.97, 0],
    [bottom, h * 0.03],
    [top, h - lip * 2],
    [top + lip, h - lip * 1.6],
    [top + lip * 1.2, h - lip * 0.6],
    [top + lip * 0.5, h],
    [top - lip * 0.3, h - lip * 0.6],
  ] as const;
}

export const cupModel = (size: Size) =>
  modelOf(`ly-${size}`, (k) =>
    k.lathe("frost", CUP_PLASTIC, profile(size), undefined, 24)
  );

export const cupStackModel = (size: Size, count: number) =>
  modelOf(`chong-${size}-${count}`, (k) => {
    const { top, bottom, height } = CUP_SIZE[size];
    const whole = profile(size);
    for (const inner of [1, 0.97, 0.94])
      k.lathe(
        "frost",
        CUP_PLASTIC,
        whole.map(([r, y]) => [r * inner, y] as const),
        undefined,
        16
      );
    const y = height - cupStep(size) * 1.4;
    const visible = [
      [bottom + ((top - bottom) * y) / height, y],
      ...whole.slice(5),
    ] as const;
    for (let i = 1; i < count; i++)
      k.lathe("frost", CUP_PLASTIC, visible, [0, i * cupStep(size), 0], 16);
    return k;
  });
