import type { IngredientId } from "../../recipes/ingredients";
import { INGREDIENT_COLOR } from "../art/palette";
import { modelOf } from "./kit";
import type { PearlLayout, PearlSlot } from "./pearl";
import {
  beaker,
  BLACK,
  label,
  panLid,
  STEEL,
  STEEL_BRIGHT,
  STEEL_DARK,
  WHITE,
} from "./props";

const NAVY = "#24407F";
const NAVY_DARK = "#182C5C";

export const pearlTableModel = ({ width, depth }: PearlLayout["table"]) =>
  modelOf("ban-tran-chau", (k) => {
    k.soft(
      "steel",
      STEEL_DARK,
      [width - 0.06, 0.86, depth - 0.06],
      [0, 0.43, 0]
    );
    for (const x of [-0.72, 0, 0.72])
      k.soft("steel", STEEL, [0.68, 0.68, 0.02], [x, 0.42, depth / 2 - 0.024]);
    k.box("steel", STEEL_BRIGHT, [width, 0.03, 0.012], [0, 0.884, depth / 2]);
    k.box("steel", STEEL, [width, 0.12, 0.014], [0, 0.95, -depth / 2 + 0.01]);

    const [px, pz] = [0.92, -0.36];
    k.soft("solid", BLACK, [0.3, 0.16, 0.32], [px, 0.98, pz]);
    k.box("solid", "#3A4046", [0.22, 0.004, 0.012], [px, 1.062, pz + 0.05]);
    k.box(
      "solid",
      "#FAFAF7",
      [0.16, 0.05, 0.003],
      [px, 1.08, pz + 0.05],
      [-0.3, 0, 0]
    );
    k.box(
      "solid",
      "#4FC06A",
      [0.012, 0.004, 0.012],
      [px + 0.1, 1.062, pz + 0.12]
    );
    k.soft(
      "solid",
      "#D5479B",
      [0.22, 0.014, 0.17],
      [0.36, 0.907, 0.42],
      [0, 0.12, 0]
    );
    return k.soft(
      "solid",
      "#E57DBB",
      [0.2, 0.01, 0.075],
      [0.37, 0.918, 0.45],
      [0, 0.16, 0]
    );
  });

export const pearlBodyModel = ({ item, shape, w, d }: PearlSlot) =>
  modelOf(`ban-${item}`, (k) => {
    const inside = INGREDIENT_COLOR[item];
    if (shape === "tray") {
      k.soft("steel", STEEL_DARK, [w * 0.88, 0.075, d * 0.86], [0, 0.0375, 0]);
      k.plate(
        "steel",
        STEEL_BRIGHT,
        [w * 0.98, 0.012, d * 0.98],
        [0, 0.071, 0],
        0.03
      );
      return k.plate(
        "solid",
        inside,
        [w * 0.82, 0.003, d * 0.78],
        [0, 0.082, 0],
        0.03
      );
    }
    k.lathe(
      "steel",
      STEEL,
      [
        [0.17, 0],
        [0.182, 0.012],
        [0.19, 0.16],
        [0.196, 0.166],
      ],
      undefined,
      32
    );
    k.lathe(
      "solid",
      NAVY,
      [
        [0.196, 0.15],
        [0.206, 0.156],
        [0.206, 0.186],
        [0.198, 0.19],
      ],
      undefined,
      32
    );
    k.tube("solid", NAVY_DARK, 0.186, 0.186, 0.014, undefined, { sides: 32 });
    k.lathe(
      "steel",
      STEEL_BRIGHT,
      [
        [0.2, 0.188],
        [0.19, 0.194],
        [0.174, 0.192],
        [0.17, 0.186],
      ],
      undefined,
      32
    );
    k.tube("solid", inside, 0.172, 0.172, 0.004, [0, 0.186, 0], { sides: 28 });
    for (const side of [-1, 1])
      k.soft("solid", NAVY, [0.034, 0.05, 0.1], [side * 0.208, 0.15, 0]);
    return k.soft("solid", WHITE, [0.09, 0.03, 0.02], [0, 0.165, 0.206]);
  });

export const pearlLidModel = ({ item, shape, w, d }: PearlSlot) =>
  shape === "tray" ? panLid(item, w * 0.99, d * 0.99, [0, 0, 0]) : potLid(item);

const potLid = (item: IngredientId) =>
  modelOf(`nap-noi-${item}`, (k) => {
    k.lathe(
      "solid",
      NAVY,
      [
        [0.204, 0],
        [0.208, 0.008],
        [0.207, 0.036],
        [0.196, 0.054],
        [0.15, 0.076],
        [0.08, 0.088],
        [0, 0.09],
      ],
      undefined,
      32
    );
    k.tube("solid", WHITE, 0.196, 0.18, 0.004, [0, -0.002, 0], { sides: 32 });
    k.ring("solid", "#C9CFD6", 0.182, 0.005, [0, -0.002, 0]);
    k.tube("solid", "#E4E8EC", 0.06, 0.05, 0.008, [0, -0.008, 0]);
    k.soft("solid", WHITE, [0.09, 0.034, 0.02], [0, 0.014, 0.207]);
    k.soft("solid", NAVY_DARK, [0.13, 0.03, 0.04], [0, 0.02, -0.2]);
    k.soft("solid", "#8FA6C9", [0.11, 0.008, 0.045], [0, 0.088, -0.055]);
    k.box("solid", "#DDE6F2", [0.05, 0.003, 0.012], [0, 0.094, -0.055]);
    return label(k, item, [0, 0.09, 0.045], 0.2, 0.062);
  });

export const pearlJugModel = (item: IngredientId) =>
  modelOf(`ca-tran-chau-${item}`, (k) => {
    const dark = item === "tc_duong_den";
    k.tube(
      "solid",
      dark ? "#8A3F22" : "#F3EAD2",
      0.062,
      0.056,
      0.085,
      [0, 0.004, 0]
    );
    beaker(k, { r: 0.07, h: 0.18, handle: dark ? -0.6 : -2.4 });
    k.soft(
      "solid",
      dark ? "#B98350" : "#F4F1EA",
      [0.02, 0.22, 0.009],
      [0.016, 0.17, -0.012],
      [-0.22, 0, -0.2]
    );
    return k;
  });
