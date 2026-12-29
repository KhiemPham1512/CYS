import * as THREE from "three";
import { INGREDIENT_COLOR } from "../art/palette";
import { modelOf, type Kit, type Vec } from "./kit";
import {
  BLACK,
  FROST_EDGE,
  frame,
  STEEL,
  STEEL_BRIGHT,
  STEEL_DARK,
  WHITE,
} from "./props";
import type { TeaBucket, TeaLayout } from "./tea";

const ALU = "#8D969B";
const ALU_DARK = "#5D666C";
const CYAN = "#1E9CC4";
const BEIGE = "#D9D0B6";
const FILL = 0.8;

export const chestModel = (c: TeaLayout["chest"]) =>
  modelOf("tu-tra", (k) => {
    const wallH = c.height - c.floorY;
    const wallY = c.floorY + wallH / 2;
    k.soft(
      "solid",
      "#EEF1F1",
      [c.width, c.floorY, c.depth],
      [0, c.floorY / 2, 0]
    );
    k.box(
      "solid",
      "#B9C2C3",
      [c.width - c.wall * 2, 0.004, c.depth - 0.1],
      [0, c.floorY + 0.002, 0]
    );
    for (const side of [-1, 1]) {
      k.box(
        "solid",
        "#DDE4E3",
        [c.wall, wallH, c.depth],
        [(side * (c.width - c.wall)) / 2, wallY, 0]
      );
      k.box(
        "solid",
        "#DDE4E3",
        [c.width, wallH, c.wall],
        [0, wallY, (side * (c.depth - c.wall)) / 2]
      );
    }
    frame(k, "solid", ALU, [c.width + 0.02, 0.024, c.depth + 0.02], 0.075, [
      0,
      c.height,
      0,
    ]);
    frame(
      k,
      "solid",
      ALU_DARK,
      [c.width - 0.09, 0.008, c.depth - 0.09],
      0.014,
      [0, c.height + 0.022, 0]
    );
    k.tube(
      "solid",
      "#FFFFFF",
      0.012,
      0.012,
      c.width * 0.6,
      [-c.width * 0.3, c.height - 0.03, -c.depth / 2 + c.wall + 0.02],
      { spin: [0, 0, -Math.PI / 2], sides: 8 }
    );
    k.box(
      "solid",
      "#C7CECF",
      [c.width * 0.94, 0.02, 0.006],
      [0, c.height - 0.12, c.depth / 2 + 0.002]
    );
    return k;
  });

export const glassDoorModel = (w: number, d: number, handleX: number) =>
  modelOf(`kinh-tra-${w}-${d}-${handleX}`, (k) => {
    k.box("glass", "#DDEFF5", [w, 0.01, d]);
    k.box(
      "glass",
      "#FFFFFF",
      [0.1, 0.002, d * 0.96],
      [-handleX * 0.5, 0.007, 0],
      [0, 0.35, 0]
    );
    frame(k, "solid", ALU, [w, 0.02, d], 0.03, [0, -0.008, 0], 0.01);
    k.soft("solid", ALU_DARK, [0.034, 0.026, d * 0.4], [handleX, 0.022, 0]);
    return k.soft(
      "solid",
      "#A9B2B6",
      [0.012, 0.014, d * 0.34],
      [handleX, 0.034, 0]
    );
  });

const TAPES = ["#F4D21F", "#57B9DE", "#5BAF52", "#8E62B8", "#E8794A"];

export const bucketModel = (b: TeaBucket, i: number) =>
  modelOf(`thung-tra-${b.item}`, (k) => {
    const { r, h } = b;
    k.lathe(
      "steel",
      STEEL,
      [
        [r * 0.94, 0],
        [r * 0.985, h * 0.97],
        [r * 1.02, h * 0.985],
        [r * 1.02, h],
        [r * 0.985, h + 0.004],
        [r * 0.96, h * 0.985],
      ],
      undefined,
      28
    );
    k.ring("steel", "#FFFFFF", r * 1.0, r * 0.02, [0, h, 0]);
    k.lathe(
      "steel",
      "#59626A",
      [
        [r * 0.965, h * 0.99],
        [r * 0.95, h * 0.6],
      ],
      undefined,
      28
    );
    const tea = new THREE.Color(INGREDIENT_COLOR[b.item]);
    k.tube(
      "solid",
      `#${tea.getHexString()}`,
      r * 0.96,
      r * 0.96,
      0.004,
      [0, h * FILL, 0],
      { sides: 28 }
    );
    k.ring(
      "solid",
      `#${tea.multiplyScalar(0.55).getHexString()}`,
      r * 0.9,
      r * 0.05,
      [0, h * FILL - r * 0.02, 0]
    );
    teaScoop(k, r, h, -1.1 - (i % 3) * 0.35);
    return k.box(
      "solid",
      TAPES[i % TAPES.length],
      [r * 0.42, 0.04, 0.003],
      [r * 0.5, h - 0.02, r * 0.88],
      [0, 0.52, 0]
    );
  });

function teaScoop(k: Kit, r: number, h: number, turn: number) {
  const [jugR, jugH] = [r * 0.44, 0.11];
  const [ux, uz] = [Math.cos(turn), -Math.sin(turn)];
  const at = (far: number, y: number) =>
    [ux * far, h * FILL + y, uz * far] as const;
  const cx = r * 0.98 - jugR - 0.012;
  k.tube("frost", FROST_EDGE, jugR, jugR * 0.7, jugH, at(cx, -0.03), {
    open: true,
  });
  k.ring("frost", FROST_EDGE, jugR, 0.003, at(cx, jugH - 0.03));
  for (const v of [0.45, 0.65, 0.85])
    k.ring(
      "solid",
      "#D9534A",
      jugR * (0.7 + 0.3 * v),
      0.0013,
      at(cx, jugH * v - 0.03)
    );
  k.box(
    "frost",
    FROST_EDGE,
    [0.07, 0.006, 0.026],
    at(cx + jugR + 0.03, jugH - 0.028),
    [0, turn, 0]
  );
  k.box(
    "frost",
    FROST_EDGE,
    [0.006, 0.05, 0.026],
    at(cx + jugR + 0.066, jugH - 0.05),
    [0, turn, 0]
  );
}

export const teaTableModel = (c: TeaLayout["counter"]) =>
  modelOf("ban-trang", (k) => {
    k.soft(
      "solid",
      "#D5DADB",
      [c.width - 0.03, 0.86, c.depth - 0.03],
      [0, 0.43, 0]
    );
    k.plate("solid", "#F1F2F0", [c.width, 0.035, c.depth], [0, 0.865, 0], 0.03);
    const [x, z] = [c.width / 2 - 0.09, -c.depth / 2 + 0.17];
    for (let i = 0; i < 9; i++) {
      k.tube("solid", i % 2 ? "#2B62C4" : "#3A74D8", 0.056, 0.058, 0.012, [
        x,
        0.9 + i * 0.016,
        z,
      ]);
      k.tube("solid", "#2B62C4", 0.05, 0.05, 0.005, [x, 0.911 + i * 0.016, z]);
    }
    return k;
  });

const BUTTONS = ["#D8343A", "#F4F4F2", "#F4F4F2", "#B0379C"];

export const sealerModel = ({ w, h, d }: TeaLayout["sealer"]) =>
  modelOf("may-ep", (k) => {
    for (const side of [-1, 1]) {
      const x = side * (w / 2 - 0.03);
      k.tube("solid", BLACK, 0.012, 0.02, 0.03, [x, 0, 0.06]);
      k.tube("solid", BLACK, 0.012, 0.02, 0.03, [x, 0, -0.09]);
      k.soft("solid", BLACK, [0.055, 0.15, 0.24], [x, 0.105, -0.01]);
      k.box("solid", BEIGE, [0.014, 0.1, 0.19], [x - side * 0.034, 0.1, 0]);
      k.tube("steel", STEEL_BRIGHT, 0.007, 0.007, 0.004, [x, 0.12, 0.111], {
        spin: [Math.PI / 2, 0, 0],
        sides: 8,
      });
      k.tube(
        "solid",
        BEIGE,
        0.021,
        0.021,
        0.026,
        [side * (w / 2 + 0.012), 0.222, 0.11],
        {
          spin: [0, 0, -Math.PI / 2],
        }
      );
      k.tube(
        "steel",
        STEEL_BRIGHT,
        0.014,
        0.014,
        0.004,
        [side * (w / 2 + 0.028) - (side < 0 ? 0.004 : 0), 0.222, 0.11],
        { spin: [0, 0, -Math.PI / 2] }
      );
    }
    k.tube("solid", "#F2F2EE", 0.009, 0.009, w, [-w / 2, 0.222, 0.11], {
      spin: [0, 0, -Math.PI / 2],
      sides: 10,
    });
    k.box("solid", BLACK, [w, h - 0.06, 0.09], [0, h / 2, -d / 2 + 0.05]);
    k.box("steel", STEEL_DARK, [0.1, 0.004, 0.12], [0, 0.014, 0.07]);
    k.box("steel", STEEL, [0.1, 0.12, 0.004], [0, 0.075, 0.012]);

    k.plate("steel", STEEL, [w * 0.8, 0.008, 0.19], [0, 0.172, 0.055], 0.03, [
      { x: 0, z: 0.012, w: 0.125, d: 0.125, r: 0.0625 },
    ]);
    k.lathe(
      "steel",
      STEEL_BRIGHT,
      [
        [0.07, 0],
        [0.08, 0],
        [0.08, 0.03],
        [0.076, 0.034],
        [0.066, 0.034],
        [0.064, 0.03],
        [0.064, 0],
      ],
      [0, 0.18, 0.067],
      28
    );
    k.tube("steel", STEEL_DARK, 0.066, 0.066, 0.018, [0, 0.228, 0.045], {
      sides: 24,
    });

    const tilt = 0.42;
    const face = (x: number, up: number, out: number): Vec => [
      x,
      0.29 + up * Math.cos(tilt) + out * Math.sin(tilt),
      0.105 - up * Math.sin(tilt) + out * Math.cos(tilt),
    ];
    const lean: Vec = [-tilt, 0, 0];
    const panelH = 0.2;
    k.soft("solid", BLACK, [w * 0.92, 0.12, 0.17], [0, 0.3, -0.03]);
    k.soft("solid", BLACK, [w * 0.92, 0.1, 0.13], [0, 0.4, -0.05]);
    k.soft("solid", BLACK, [w * 0.92, 0.055, 0.1], [0, 0.262, 0.05]);
    k.box("solid", "#F4F4F2", [w * 0.7, 0.026, 0.002], [0, 0.262, 0.1005]);
    k.box("solid", BLACK, [w * 0.68, 0.021, 0.002], [0, 0.262, 0.1012]);
    k.add(
      "solid",
      "#E23A34",
      new THREE.CylinderGeometry(0.014, 0.014, 0.003, 3).rotateX(Math.PI / 2),
      [0, 0.26, 0.103]
    );
    const panel = (color: string, size: Vec, x: number, up: number, out = 0) =>
      k.box("solid", color, size, face(x, up, out), lean);
    k.soft(
      "solid",
      CYAN,
      [w * 0.97, panelH, 0.024],
      face(0, panelH / 2, -0.012),
      lean
    );
    panel("#2C4C86", [w * 0.95, 0.014, 0.003], 0, panelH - 0.014);
    for (const x of [-0.058, 0.058]) {
      panel("#22080A", [0.068, 0.036, 0.004], x, 0.15);
      for (let i = 0; i < 3; i++)
        panel(
          "#FF3B30",
          [0.011, 0.024, 0.003],
          x + (i - 1) * 0.018,
          0.15,
          0.002
        );
    }
    BUTTONS.forEach((color, i) =>
      panel(color, [0.044, 0.026, 0.008], (i - 1.5) * 0.05, 0.1)
    );
    for (let i = 0; i < 12; i++)
      k.box(
        "solid",
        WHITE,
        [0.026, 0.01, 0.002],
        face((i - 5.5) * 0.0222, 0.045 + Math.sin(i * 0.62) * 0.015, 0.001),
        [-tilt, 0, Math.cos(i * 0.62) * 0.38]
      );

    const r = 0.036;
    for (const z of [-0.055, -0.125]) {
      const y = h + r * 0.55;
      const along: Vec = [0, 0, -Math.PI / 2];
      k.tube("solid", "#23282C", r, r, w * 0.76, [-w * 0.38, y, z], {
        spin: along,
      });
      for (let i = 0; i < 6; i++)
        k.tube(
          "solid",
          "#59626A",
          r * 1.05,
          r * 1.05,
          0.004,
          [(i - 2.5) * w * 0.13, y, z],
          { spin: along }
        );
      for (const side of [-1, 1])
        k.soft(
          "solid",
          "#3A4147",
          [0.014, r * 2, 0.03],
          [side * w * 0.4, y - r * 0.4, z]
        );
    }
    return k;
  });
