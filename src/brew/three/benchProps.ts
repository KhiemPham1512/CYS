import * as THREE from "three";
import type { IngredientId } from "../../recipes/ingredients";
import { INGREDIENT_COLOR } from "../art/palette";
import type { BenchLayout } from "./bench";
import { modelOf } from "./kit";
import { slabGeometry, type Rect } from "./look";
import { iceGeometry } from "./pieces";
import {
  beaker,
  BLACK,
  frame,
  panLid,
  squeezeBottle,
  STEEL,
  STEEL_BRIGHT,
  STEEL_DARK,
  well,
} from "./props";

const SHADE = "#9BA3AA";
const WOOD = "#C99B62";
const SAUCE = { w: 0.44, d: 0.56, z: 0.05 };
const ICE = 0.39;
const PIT = { w: 1.18, d: 0.73 };

const around = (x: number, z: number, w: number, d: number): Rect => ({
  x0: x - w / 2,
  x1: x + w / 2,
  z0: z - d / 2,
  z1: z + d / 2,
});

export const counterTop = (l: BenchLayout) =>
  slabGeometry(
    around(0, 0, 2.6, 1.3),
    0.04,
    [
      around(0, 0, PIT.w, PIT.d),
      around(l.sauceDrawer.x, SAUCE.z, SAUCE.w, SAUCE.d),
      around(l.iceBin.x, l.iceBin.z, ICE, ICE),
    ],
    0.008
  );

export const counterModel = (l: BenchLayout) =>
  modelOf("ban-da", (k) => {
    const y = l.counterY;
    k.soft("steel", STEEL, [2.6, 0.6, 1.26], [0, 0.3, 0]);
    k.box("steel", STEEL, [2.6, 0.3, 0.04], [0, 0.71, 0.61]);
    k.box("steel", STEEL, [2.6, 0.3, 0.04], [0, 0.71, -0.61]);
    for (const side of [-1, 1])
      k.box("steel", STEEL, [0.04, 0.3, 1.2], [side * 1.28, 0.71, 0]);
    for (const x of [-0.96, -0.32, 0.32, 0.96]) {
      k.soft("steel", STEEL_BRIGHT, [0.58, 0.66, 0.02], [x, 0.42, 0.64]);
      k.soft("steel", STEEL_DARK, [0.3, 0.02, 0.03], [x, 0.7, 0.66]);
    }

    k.box("solid", "#3A4046", [PIT.w, 0.01, PIT.d], [0, y - 0.05, 0]);
    frame(k, "steel", STEEL_BRIGHT, [PIT.w + 0.05, 0.01, PIT.d + 0.05], 0.025, [
      0,
      y,
      0,
    ]);
    for (const row of [-0.5, 0.5])
      k.box(
        "steel",
        STEEL_BRIGHT,
        [PIT.w, 0.012, 0.03],
        [0, y - 0.008, row * 0.24]
      );
    for (const col of [-0.5, 0.5])
      k.box(
        "steel",
        STEEL_BRIGHT,
        [0.044, 0.012, PIT.d],
        [col * 0.38, y - 0.009, 0]
      );

    const { x: sx } = l.sauceDrawer;
    well(k, "steel", SHADE, [SAUCE.w, 0.24, SAUCE.d], [sx, y, SAUCE.z]);
    frame(
      k,
      "steel",
      STEEL_BRIGHT,
      [SAUCE.w + 0.04, 0.008, SAUCE.d + 0.05],
      0.022,
      [sx, y, SAUCE.z]
    );
    frame(k, "steel", STEEL_DARK, [SAUCE.w, 0.012, SAUCE.d], 0.02, [
      sx,
      y - 0.045,
      SAUCE.z,
    ]);
    k.add("solid", undefined, iceGeometry(0.4, 0.52), [sx, y - 0.09, SAUCE.z]);

    const { x: ix, z: iz } = l.iceBin;
    well(k, "steel", SHADE, [ICE, 0.14, ICE], [ix, y, iz]);
    frame(k, "steel", STEEL_BRIGHT, [ICE + 0.05, 0.014, ICE + 0.05], 0.026, [
      ix,
      y,
      iz,
    ]);
    return k;
  });

export const sauceLidModel = () =>
  modelOf("nap-ngan-sot", (k) => {
    for (const side of [-1, 1]) {
      k.plate("steel", STEEL, [0.46, 0.012, 0.285], [0.23, 0, side * 0.146]);
      k.plate(
        "steel",
        STEEL_BRIGHT,
        [0.4, 0.004, 0.225],
        [0.23, 0.011, side * 0.146]
      );
      k.soft(
        "steel",
        STEEL_DARK,
        [0.03, 0.016, 0.16],
        [0.425, 0.02, side * 0.146]
      );
    }
    return k;
  });

export const sauceBottleModel = (item: IngredientId) =>
  modelOf(`chai-sot-${item}`, (k) =>
    squeezeBottle(k, INGREDIENT_COLOR[item], 0.125, 0.25)
  );

export const trayLidModel = (item: IngredientId) =>
  panLid(item, 0.355, 0.216, [0, -0.007, 0.105]);

export const iceLidModel = () =>
  modelOf("nap-thung-da", (k) => {
    k.plate("steel", STEEL, [0.45, 0.014, 0.44], [0, -0.007, 0.215], 0.03);
    k.plate("steel", STEEL_BRIGHT, [0.38, 0.006, 0.15], [0, 0.006, 0.12]);
    k.plate("steel", STEEL_BRIGHT, [0.38, 0.006, 0.15], [0, 0.006, 0.31]);
    k.soft("steel", STEEL_BRIGHT, [0.4, 0.022, 0.022], [0, 0.016, 0.215]);
    k.soft("steel", STEEL_DARK, [0.16, 0.014, 0.028], [0, 0.014, 0.41]);
    return k;
  });

export const iceScoopModel = () =>
  modelOf("xeng-da", (k) =>
    k
      .add(
        "steel",
        STEEL_BRIGHT,
        new THREE.CylinderGeometry(0.05, 0.042, 0.13, 14, 1, true, 0, Math.PI)
          .rotateX(Math.PI / 2)
          .rotateZ(Math.PI / 2),
        [-0.03, 0.05, -0.02],
        [0.1, 0.7, 0]
      )
      .soft(
        "steel",
        STEEL_BRIGHT,
        [0.022, 0.018, 0.13],
        [0.052, 0.062, 0.078],
        [0.12, 0.7, 0]
      )
  );

const RACK_CUPS = [
  { x: 0.13, z: -0.05, r: 0.052, h: 0.2, handle: -0.5 },
  { x: -0.01, z: -0.06, r: 0.048, h: 0.17, handle: -2.4 },
  { x: -0.14, z: -0.04, r: 0.04, h: 0.13, handle: -1.9 },
  { x: 0.06, z: 0.06, r: 0.036, h: 0.1, handle: -1.2 },
  { x: -0.07, z: 0.065, r: 0.032, h: 0.08, handle: -2 },
];

export const cupRackModel = () =>
  modelOf("khay-ca-dong", (k) => {
    frame(k, "steel", STEEL_BRIGHT, [0.45, 0.018, 0.26], 0.014, [0, 0, 0]);
    k.box("steel", "#A7AEB4", [0.425, 0.012, 0.235], [0, 0.006, 0]);
    const hole = new THREE.CircleGeometry(0.0085, 6).rotateX(-Math.PI / 2);
    for (let row = 0; row < 7; row++)
      for (let col = 0; col < 13; col++)
        k.add("solid", BLACK, hole, [
          (col - 6 + (row % 2 ? 0.25 : -0.25)) * 0.0315,
          0.013,
          (row - 3) * 0.031,
        ]);
    for (const { x, z, r, h, handle } of RACK_CUPS)
      beaker(k, { r, h, at: [x, 0.014, z], flip: true, handle });
    return k;
  });

export const shelfModel = (l: BenchLayout) =>
  modelOf("ke-tren", (k) => {
    const { x, y, z, width } = l.shelf;
    k.soft("steel", STEEL, [width, 0.03, 0.36], [x, y, z]);
    k.box(
      "steel",
      STEEL_BRIGHT,
      [width, 0.05, 0.012],
      [x, y - 0.012, z + 0.18]
    );
    for (const side of [-1, 1]) {
      k.soft("steel", STEEL, [0.045, 0.45, 0.045], [side * 1.12, 1.125, z]);
      k.box(
        "steel",
        STEEL_DARK,
        [0.03, 0.03, 0.26],
        [side * 1.12, y - 0.07, z + 0.08],
        [-0.5, 0, 0]
      );
    }
    const top = y + 0.015;
    for (const s of [l.cupStacks.M, l.cupStacks.L]) {
      k.plate("solid", WOOD, [0.32, 0.018, 0.29], [s.x, top, z], 0.03);
      frame(
        k,
        "solid",
        "#D8AE78",
        [0.32, 0.024, 0.29],
        0.014,
        [s.x, top, z],
        0.03
      );
      k.add(
        "solid",
        "#FCFCFA",
        new THREE.BoxGeometry(0.27, 0.005, 0.25),
        [s.x, top + 0.021, z],
        [0, 0.09, 0]
      );
    }
    return k;
  });
export const CLOTH_TOP = 0.024;

export const waterModel = ({ r, h }: BenchLayout["water"]) =>
  modelOf("binh-nuoc", (k) => {
    for (const a of [0.8, 2.35, 3.9, 5.5])
      k.tube("solid", BLACK, 0.008, 0.008, 0.03, [
        Math.cos(a) * r * 0.8,
        0,
        Math.sin(a) * r * 0.8,
      ]);
    k.tube("solid", BLACK, r * 1.03, r * 1.03, 0.02, [0, 0.025, 0]);
    k.tube("steel", STEEL_BRIGHT, r, r, h * 0.76, [0, 0.045, 0], { sides: 28 });
    k.tube("solid", BLACK, r * 0.9, r * 1.05, 0.03, [0, 0.045 + h * 0.76, 0], {
      sides: 28,
    });
    k.tube("solid", BLACK, r * 0.28, r * 0.34, 0.022, [0, 0.075 + h * 0.76, 0]);
    k.soft("solid", BLACK, [0.03, 0.034, 0.05], [0, 0.085, r + 0.015]);
    k.tube("solid", BLACK, 0.008, 0.01, 0.03, [0, 0.045, r + 0.034]);
    k.soft("solid", "#3E4449", [0.012, 0.034, 0.012], [0, 0.112, r + 0.03]);
    k.soft(
      "solid",
      "#7CC4E8",
      [0.012, h * 0.4, 0.008],
      [0, 0.045 + h * 0.46, r + 0.002]
    );
    for (const side of [-1, 1])
      k.soft(
        "solid",
        BLACK,
        [0.02, 0.03, 0.05],
        [side * (r + 0.008), h * 0.68, 0]
      );
    return k;
  });

export const socolaModel = () =>
  modelOf("chai-socola", (k) =>
    k
      .lathe("solid", INGREDIENT_COLOR.sot_socola, [
        [0, 0],
        [0.046, 0],
        [0.05, 0.01],
        [0.05, 0.075],
        [0.041, 0.11],
        [0.042, 0.13],
        [0.05, 0.165],
        [0.048, 0.19],
        [0.026, 0.218],
        [0.022, 0.222],
      ])
      .tube("solid", "#2A130B", 0.027, 0.029, 0.026, [0, 0.218, 0])
      .tube("solid", "#2A130B", 0.008, 0.013, 0.02, [0, 0.244, 0])
      .soft("solid", "#E9D9C6", [0.05, 0.034, 0.004], [0, 0.045, 0.049])
  );
