// Bố cục hình học khu Tủ trà + máy ép 3D (TS thuần để test Vitest).
import type { IngredientId } from "../../recipes/ingredients";
import type { PerformedStep } from "../engine/types";
import { COUNTER_Y } from "./bench";
import type { TeaDoor } from "./pick";

// Ly khu trà đứng giữa quầy nhỏ bên phải tủ, trước máy ép: lùi vào trong vì camera nhìn từ trên,
// ly sát mép trước bị phóng to che ca trà.
export const TEA_CUP_OFFSET_X = 0.65;
export const TEA_CUP_Z = 0.08;

export type TeaBucket = {
  item: IngredientId;
  door: TeaDoor; // cánh kính kéo của nửa tủ chứa thùng
  x: number;
  y: number; // đáy thùng
  z: number;
  r: number;
  h: number;
  hit: { w: number; d: number }; // vùng chạm vô hình cả ô, cao tới miệng thùng
};

export type TeaLayout = {
  chest: {
    x: number;
    z: number;
    width: number;
    depth: number;
    height: number; // mép trên vỏ tủ
    floorY: number;
    wall: number;
    inner: { x0: number; x1: number; z0: number; z1: number };
    glassY: [number, number]; // ray cánh trái (dưới), cánh phải (trên)
  };
  counter: { x: number; z: number; width: number; depth: number };
  pitcher: { x: number; y: number; z: number; r: number; h: number };
  sealer: { x: number; y: number; z: number; w: number; h: number; d: number };
  water: {
    item: "nuoc_loc";
    x: number;
    y: number;
    z: number;
    r: number;
    h: number;
  };
  buckets: TeaBucket[];
};

// Tủ mát nằm (quán thật): 2 cánh kính kéo trên mặt, thùng inox đựng trà có ca đong bên trong.
// To hơn tủ thật (~1.4 m) vì khung Dễ chỉ ~390 × 209 px: thùng nhỏ cần ~40 px để chạm.
const CHEST_X = 3.15;
const CHEST_Z = -0.05;
const CHEST_W = 1.7;
const CHEST_D = 0.8;
const CHEST_H = 0.88;
const WALL = 0.05;
const IN_X0 = CHEST_X - CHEST_W / 2 + WALL;
const IN_X1 = CHEST_X + CHEST_W / 2 - WALL;
const IN_Z0 = CHEST_Z - CHEST_D / 2 + WALL;
const IN_Z1 = CHEST_Z + CHEST_D / 2 - WALL;
const RIM_Y = 0.85; // miệng thùng ngang nhau, dưới cánh kính
const HALF = (IN_X1 - IN_X0) / 2;
const BACK_Z = IN_Z0 + 0.19;
const BUCKET_H = 0.3;

function bucket(
  item: IngredientId,
  door: TeaDoor,
  x: number,
  z: number,
  r: number,
  cellW: number,
  cellD: number
): TeaBucket {
  const h = BUCKET_H;
  return {
    item,
    door,
    x,
    y: RIM_Y - h,
    z,
    r,
    h,
    hit: { w: cellW - 0.01, d: cellD - 0.01 },
  };
}

export function teaLayout(): TeaLayout {
  const L = "cua_tu_tra_trai" as const;
  const R = "cua_tu_tra_phai" as const;
  const bigW = HALF / 2;
  const smallW = HALF / 3;
  const frontSmallZ = IN_Z1 - 0.13;
  const frontRightZ = IN_Z1 - 0.17;
  const lx = (i: number, w: number) => IN_X0 + w * (i + 0.5);
  const rx = (i: number) => IN_X0 + HALF + bigW * (i + 0.5);
  return {
    chest: {
      x: CHEST_X,
      z: CHEST_Z,
      width: CHEST_W,
      depth: CHEST_D,
      height: CHEST_H,
      floorY: RIM_Y - BUCKET_H,
      wall: WALL,
      inner: { x0: IN_X0, x1: IN_X1, z0: IN_Z0, z1: IN_Z1 },
      glassY: [0.895, 0.925],
    },
    counter: { x: 4.36, z: 0.04, width: 0.62, depth: 0.92 },
    // Ca trà trước mặt ly, giữa quầy: sát mép phải thì phối cảnh đẩy ra ngoài khung.
    pitcher: { x: 4.25, y: COUNTER_Y, z: 0.41, r: 0.065, h: 0.2 },
    sealer: { x: 4.22, y: COUNTER_Y, z: -0.26, w: 0.28, h: 0.46, d: 0.3 },
    water: {
      item: "nuoc_loc",
      x: 4.56,
      y: COUNTER_Y,
      z: -0.24,
      r: 0.055,
      h: 0.3,
    },
    buckets: [
      bucket("hong_tra_co", L, lx(0, bigW), BACK_Z, 0.17, bigW, 0.36),
      bucket("tra_xanh_co", L, lx(1, bigW), BACK_Z, 0.17, bigW, 0.36),
      bucket(
        "hong_tra_khong",
        L,
        lx(0, smallW),
        frontSmallZ,
        0.115,
        smallW,
        0.3
      ),
      bucket(
        "tra_xanh_khong",
        L,
        lx(1, smallW),
        frontSmallZ,
        0.115,
        smallW,
        0.3
      ),
      bucket("olong_khong", L, lx(2, smallW), frontSmallZ, 0.115, smallW, 0.3),
      bucket("xi_muoi", R, rx(0), BACK_Z, 0.16, bigW, 0.34),
      bucket("vai_thieu", R, rx(1), BACK_Z, 0.16, bigW, 0.34),
      bucket("olong_co", R, rx(0), frontRightZ, 0.16, bigW, 0.32),
      bucket("bi_dao", R, rx(1), frontRightZ, 0.16, bigW, 0.32),
    ],
  };
}

const PITCHER_ML = 1000;

/** Mực nước ca trà (0–1 của ca 1 L) và món đong sau cùng để tô màu. */
export function pitcherFill(steps: readonly PerformedStep[]): {
  fill: number;
  item?: IngredientId;
} {
  let ml = 0;
  let item: IngredientId | undefined;
  for (const st of steps) {
    if (!st.item) continue;
    item = st.item;
    if (st.amount && "n" in st.amount && st.amount.unit === "ml") {
      ml += st.amount.n;
    }
  }
  const fill = Math.min(1, ml / PITCHER_ML);
  return item ? { fill, item } : { fill };
}
