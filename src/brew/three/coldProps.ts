import * as THREE from "three";
import type { IngredientId } from "../../recipes/ingredients";
import { INGREDIENT_COLOR } from "../art/palette";
import type { ColdLayout, ColdSlot } from "./cold";
import { modelOf, type Kit, type Vec } from "./kit";
import {
  BLACK,
  beaker,
  FROST_EDGE,
  squeezeBottle,
  STEEL,
  STEEL_BRIGHT,
  STEEL_DARK,
  WHITE,
} from "./props";

const SHELL = "#EFF3F4";
const INNER = "#FAFCFC";
const LID_GREY = "#8FA3A6";
const WIRE = "#FBFCFC";
const CARTON = "#4FB4D8";

export const fridgeModel = (f: ColdLayout["fridge"]) =>
  modelOf("tu-lanh", (k) => {
    const { x0, x1, z0 } = f.inner;
    const sideW = (f.width - (x1 - x0)) / 2;
    const bodyH = f.innerTop - f.plinth;
    const midY = f.plinth + bodyH / 2;
    const front = f.z + f.depth / 2;
    const roofH = f.height - f.innerTop;
    k.soft(
      "solid",
      SHELL,
      [f.width, f.plinth, f.depth],
      [f.x, f.plinth / 2, f.z]
    );
    k.soft(
      "solid",
      "#D3D9DC",
      [f.width * 0.96, 0.15, 0.02],
      [f.x, f.plinth - 0.1, front + 0.008]
    );
    for (let i = 0; i < 13; i++)
      k.box(
        "solid",
        BLACK,
        [0.062, 0.05, 0.004],
        [f.x + (i - 6) * 0.1, f.plinth - 0.1, front + 0.019]
      );
    for (const side of [-1, 1])
      k.soft(
        "solid",
        SHELL,
        [sideW, bodyH, f.depth],
        [f.x + (side * (f.width - sideW)) / 2, midY, f.z]
      );
    k.soft(
      "solid",
      SHELL,
      [f.width, roofH, f.depth],
      [f.x, f.innerTop + roofH / 2, f.z]
    );
    const crown = new THREE.CylinderGeometry(
      roofH * 0.9,
      roofH * 0.9,
      f.width,
      14,
      1,
      false,
      0,
      Math.PI / 2
    ).rotateZ(Math.PI / 2);
    k.add("solid", "#2F86C9", crown.scale(1, 1, 0.42), [
      f.x,
      f.innerTop + 0.02,
      front - 0.01,
    ]);
    k.box(
      "solid",
      "#BFE3F5",
      [f.width * 0.9, 0.02, 0.01],
      [f.x, f.innerTop + 0.035, front + 0.098]
    );
    return k;
  });

export const shelvesModel = (f: ColdLayout["fridge"]) =>
  modelOf("ke-luoi", (k) => {
    const { x0, x1, z0, z1 } = f.inner;
    const [w, d] = [x1 - x0, z1 - z0 - 0.02];
    const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const bodyH = f.innerTop - f.plinth;
    const midY = f.plinth + bodyH / 2;
    k.box("solid", INNER, [w, bodyH, 0.01], [cx, midY, z0 - 0.005]);
    for (const x of [-0.25, 0.25])
      k.box("solid", "#AEB6BA", [0.03, bodyH, 0.006], [cx + x * w, midY, z0]);
    for (const x of [x0 + 0.012, x1 - 0.012])
      k.box("solid", BLACK, [0.012, bodyH, 0.02], [x, midY, z1 - 0.06]);
    k.box(
      "solid",
      "#FFFFFF",
      [w * 0.94, 0.02, 0.03],
      [cx, f.innerTop - 0.014, z1 - 0.05]
    );
    for (const y of f.shelfY) {
      for (const z of [z0 + 0.03, cz, z1 - 0.02])
        k.box("solid", WIRE, [w, 0.01, 0.01], [cx, y - 0.013, z]);
      k.box("solid", WIRE, [w, 0.009, 0.009], [cx, y - 0.036, z1 - 0.016]);
      const rods = 30;
      for (let i = 0; i <= rods; i++)
        k.box(
          "solid",
          WIRE,
          [0.007, 0.007, d],
          [x0 + (w * i) / rods, y - 0.0045, cz]
        );
      for (let i = 0; i < 10; i++)
        k.box(
          "solid",
          WIRE,
          [0.007, 0.024, 0.007],
          [x0 + (w * (i + 0.5)) / 10, y - 0.024, z1 - 0.016]
        );
    }
    const top = f.shelfY[2];
    for (const x of [0.5, 0.63]) carton(k, [f.x + x, top, -0.34]);
    cup(k, [f.x - 0.5, f.shelfY[1], -0.56], "#5E9BC8", "#3B302A");
    return k;
  });

function carton(k: Kit, [x, y, z]: Vec) {
  k.box("solid", CARTON, [0.1, 0.19, 0.1], [x, y + 0.095, z]);
  k.box("solid", "#FFFFFF", [0.06, 0.05, 0.002], [x, y + 0.13, z + 0.051]);
  k.box("solid", "#2C6F9C", [0.1, 0.03, 0.002], [x, y + 0.04, z + 0.051]);
  const roof = new THREE.CylinderGeometry(0.0001, 0.0708, 0.05, 4, 1)
    .rotateY(Math.PI / 4)
    .scale(1, 1, 1);
  k.add("solid", "#6CC4E3", roof, [x, y + 0.215, z]);
  k.box("solid", CARTON, [0.1, 0.03, 0.008], [x, y + 0.24, z]);
}

function cup(k: Kit, [x, y, z]: Vec, band: string, fill: string, h = 0.085) {
  k.tube("solid", fill, 0.062, 0.052, h, [x, y, z], { sides: 18 });
  k.tube("solid", band, 0.0615, 0.055, h * 0.6, [x, y + h * 0.24, z], {
    sides: 18,
  });
  k.tube("solid", "#EDF1F2", 0.069, 0.066, 0.01, [x, y + h, z], { sides: 18 });
  return k.tube("solid", "#C6CDD1", 0.05, 0.05, 0.002, [x, y + h + 0.01, z], {
    sides: 18,
  });
}

export const fridgeDoorModel = (f: ColdLayout["fridge"]) =>
  modelOf("canh-tu-lanh", (k) => {
    const { width: w, y0, y1, thickness: t } = f.door;
    const [h, mid, bar] = [y1 - y0, (y0 + y1) / 2, 0.055];
    const grey = "#9DA7AE";
    for (const x of [bar / 2, w - bar / 2])
      k.soft("solid", grey, [bar, h, t], [x, mid, t / 2]);
    for (const y of [y0 + bar / 2, y1 - bar / 2])
      k.soft("solid", grey, [w - bar * 2, bar, t], [w / 2, y, t / 2]);
    for (const x of [bar + 0.006, w - bar - 0.006])
      k.box("solid", "#3E464C", [0.008, h - bar * 2, t * 0.7], [x, mid, t / 2]);
    k.box(
      "glass",
      "#DDF0F7",
      [w - bar * 2, h - bar * 2, 0.012],
      [w / 2, mid, t / 2]
    );
    k.box(
      "glass",
      "#FFFFFF",
      [0.09, h - bar * 2.6, 0.002],
      [w * 0.24, mid, t / 2 + 0.008],
      [0, 0, -0.12]
    );
    k.soft("solid", "#5C666D", [0.03, 0.34, 0.03], [w - 0.03, mid, t + 0.022]);
    return k;
  });

const CREAM = "#FBF7EC";

function fruit(k: Kit, item: IngredientId, h: number) {
  const color = INGREDIENT_COLOR[item];
  k.tube("frost", FROST_EDGE, 0.062, 0.06, h * 0.86, undefined, { sides: 20 });
  for (let i = 0; i < 6; i++) {
    const at: Vec = [((i % 3) - 1) * 0.006, 0.008 + i * h * 0.13, 0];
    k.tube("solid", "#C4CF3A", 0.054, 0.054, h * 0.09, at, { sides: 18 });
    k.tube("solid", color, 0.05, 0.05, 0.002, [at[0], at[1] + h * 0.09, at[2]]);
  }
  k.tube("solid", "#F4C21D", 0.068, 0.068, 0.026, [0, h * 0.85, 0], {
    sides: 20,
  });
  k.ring("solid", BLACK, 0.063, 0.004, [0, h * 0.85 + 0.026, 0]);
}

export function coldItemModel({ item, shape, w, h, d }: ColdSlot) {
  const color = INGREDIENT_COLOR[item];
  return modelOf(`lanh-${item}`, (k) => {
    switch (shape) {
      case "tray":
        return k;
      case "cup": {
        const body = h * 0.86;
        k.tube("solid", "#B79CB0", 0.058, 0.05, body * 0.78, undefined, {
          sides: 22,
        });
        k.tube(
          "solid",
          "#DB86DC",
          0.0585,
          0.0535,
          body * 0.46,
          [0, body * 0.2, 0],
          {
            sides: 22,
          }
        );
        k.tube("solid", WHITE, 0.02, 0.02, 0.004, [0.016, body * 0.38, 0.05], {
          spin: [Math.PI / 2 - 0.08, 0, 0],
        });
        k.tube("frost", FROST_EDGE, 0.062, 0.058, body * 0.12, [
          0,
          body * 0.77,
          0,
        ]);
        k.tube("solid", "#F2F3F4", 0.068, 0.068, 0.01, [0, body * 0.86, 0], {
          sides: 22,
        });
        return k.box(
          "steel",
          STEEL_BRIGHT,
          [0.012, 0.07, 0.004],
          [-0.012, body * 0.98, 0],
          [0, 0, 0.12]
        );
      }
      case "bowls":
        cup(k, [0, 0, 0], "#5E9BC8", color);
        return cup(k, [0.004, 0.092, 0.002], "#5E9BC8", color, 0.078);
      case "jar":
        fruit(k, item, h);
        return k;
      case "squareBottle":
        return squeezeBottle(k, color, w, h, item === "sua_dac" ? 0.5 : 0.94);
      case "bottle":
        return k
          .lathe("solid", "#F5F4F1", [
            [0, 0],
            [0.043, 0],
            [0.045, 0.01],
            [0.045, h * 0.56],
            [0.036, h * 0.68],
            [0.015, h * 0.82],
            [0.014, h * 0.94],
          ])
          .tube("solid", color, 0.0458, 0.0458, h * 0.32, [0, h * 0.14, 0], {
            sides: 20,
          })
          .tube("solid", "#E9D9F0", 0.0462, 0.0462, h * 0.06, [0, h * 0.26, 0])
          .tube("solid", color, 0.018, 0.018, h * 0.07, [0, h * 0.93, 0]);
      case "milk":
        k.soft("solid", CREAM, [0.13, h * 0.68, d], [-0.014, h * 0.34, 0]);
        k.add(
          "solid",
          CREAM,
          new THREE.CylinderGeometry(0.03, 0.082, h * 0.2, 4, 1).rotateY(
            Math.PI / 4
          ),
          [-0.014, h * 0.77, 0]
        );
        k.tube("solid", "#2F7FC0", 0.026, 0.026, h * 0.1, [
          -0.014,
          h * 0.86,
          0,
        ]);
        k.ring(
          "solid",
          CREAM,
          h * 0.2,
          0.012,
          [0.03, h * 0.6, 0],
          [0, 0, -Math.PI / 2],
          Math.PI
        );
        k.box(
          "solid",
          "#58B7E0",
          [0.1, h * 0.32, 0.002],
          [-0.014, h * 0.34, d / 2 + 0.001]
        );
        return k.box(
          "solid",
          "#FFFFFF",
          [0.06, h * 0.1, 0.002],
          [-0.014, h * 0.37, d / 2 + 0.002]
        );
      case "beaker":
        k.tube("solid", color, 0.062, 0.056, h * 0.74, [0, 0.005, 0], {
          sides: 20,
        });
        beaker(k, { r: 0.07, h: h * 0.94, marks: "#D8D2E4" });
        return k.tube("solid", "#EEF1F2", 0.074, 0.074, 0.012, [
          0,
          h * 0.93,
          0,
        ]);
      case "steel":
        k.lathe("steel", STEEL, [
          [0, 0],
          [0.062, 0],
          [0.064, 0.012],
          [0.056, h * 0.7],
          [0.06, h * 0.9],
        ]);
        k.tube("steel", STEEL_BRIGHT, 0.05, 0.062, 0.016, [0, h * 0.9, 0]);
        k.tube("solid", BLACK, 0.012, 0.012, 0.016, [0, h * 0.96, 0]);
        k.soft("solid", BLACK, [0.016, h * 0.62, 0.02], [0.086, h * 0.5, 0]);
        for (const y of [0.22, 0.78])
          k.soft("solid", BLACK, [0.034, 0.016, 0.02], [0.072, h * y, 0]);
        return k.soft(
          "steel",
          STEEL_DARK,
          [0.036, 0.02, 0.03],
          [-0.062, h * 0.86, 0],
          [0, 0, 0.5]
        );
      case "iceCream":
        k.plate("solid", CREAM, [w * 0.92, h * 0.74, d * 0.9], undefined, 0.05);
        k.plate(
          "solid",
          "#E9C46A",
          [w * 0.935, h * 0.3, d * 0.915],
          [0, h * 0.2, 0],
          0.052
        );
        k.plate(
          "solid",
          color,
          [w * 0.86, 0.01, d * 0.84],
          [0, h * 0.72, 0],
          0.05
        );
        return k.plate(
          "frost",
          FROST_EDGE,
          [w, 0.018, d],
          [0, h * 0.8, 0],
          0.056
        );
    }
  });
}

export const freezerModel = (f: ColdLayout["freezer"]) =>
  modelOf("tu-dong", (k) => {
    const wallH = f.height - f.floorY;
    const wallY = f.floorY + wallH / 2;
    const holeD = f.depth - f.ledgeDepth;
    const holeZ = -f.depth / 2 + holeD / 2;
    const ledgeZ = f.depth / 2 - f.ledgeDepth / 2;
    k.soft("solid", SHELL, [f.width, f.floorY, f.depth], [0, f.floorY / 2, 0]);
    for (const side of [-1, 1])
      k.box(
        "solid",
        SHELL,
        [f.wall, wallH, holeD],
        [(side * (f.width - f.wall)) / 2, wallY, holeZ]
      );
    k.box(
      "solid",
      SHELL,
      [f.width - f.wall * 2, wallH, f.wall],
      [0, wallY, -f.depth / 2 + f.wall / 2]
    );
    k.soft("solid", SHELL, [f.width, wallH, f.ledgeDepth], [0, wallY, ledgeZ]);
    k.plate(
      "solid",
      LID_GREY,
      [f.width + 0.01, 0.024, f.ledgeDepth],
      [0, f.height - 0.018, ledgeZ + 0.004]
    );
    k.soft(
      "solid",
      "#C3CDD0",
      [0.2, 0.05, 0.03],
      [0, f.height - 0.06, f.depth / 2 + 0.008]
    );
    const z = f.depth / 2 + 0.002;
    k.box("solid", "#CBD4D7", [f.width * 0.86, 0.004, 0.004], [0, 0.62, z]);
    k.box("solid", "#CBD4D7", [f.width * 0.86, 0.004, 0.004], [0, 0.14, z]);
    for (let i = 0; i < 7; i++)
      k.box(
        "solid",
        "#9AA5AA",
        [0.03, 0.006, 0.004],
        [f.width * 0.26, 0.08 + i * 0.012, z]
      );
    const basket = f.width * 0.22;
    for (let i = 0; i < 6; i++) {
      const y = f.floorY + 0.03 + i * 0.024;
      k.box("solid", WIRE, [0.004, 0.004, holeD * 0.7], [-basket, y, holeZ]);
      k.box(
        "solid",
        WIRE,
        [0.004, 0.15, 0.004],
        [-basket, f.floorY + 0.08, holeZ + (i - 2.5) * holeD * 0.13]
      );
    }
    return k;
  });

export const freezerLidModel = (f: ColdLayout["freezer"]) =>
  modelOf("nap-tu-dong", (k) => {
    const d = f.depth - f.ledgeDepth;
    k.plate("solid", LID_GREY, [f.width + 0.01, 0.03, d], [0, 0, d / 2]);
    k.soft("solid", "#DDE3E5", [0.22, 0.02, 0.04], [0, 0.032, d - 0.05]);
    k.box("solid", "#6F8286", [0.18, 0.004, 0.022], [0, 0.043, d - 0.05]);
    k.box(
      "solid",
      "#F2F5F5",
      [f.width - 0.1, 0.012, d - 0.08],
      [0, -0.006, d / 2]
    );
    const spike = new THREE.ConeGeometry(0.042, 0.03, 4, 1)
      .rotateY(Math.PI / 4)
      .rotateX(Math.PI);
    for (let row = 0; row < 9; row++)
      for (let col = 0; col < 9; col++)
        k.add("solid", "#FFFFFF", spike, [
          (col - 4) * 0.06,
          -0.027,
          d / 2 + (row - 4) * 0.066,
        ]);
    return k;
  });
