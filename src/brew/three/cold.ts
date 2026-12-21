// Bố cục hình học khu Tủ lạnh đứng + tủ đông 3D (TS thuần để test Vitest, không kéo react-native).
import type { IngredientId } from "../../recipes/ingredients";
import type { ColdStation } from "./pick";
import { COUNTER_Y } from "./bench";

// Ly khu 0 đứng trên gờ trước của tủ đông (x = -2.95), không có quầy phụ để khung camera hẹp lại.
export const COLD_CUP_OFFSET_X = 0.65;

export type ColdShape =
  | "tray"
  | "box"
  | "smallBox"
  | "can"
  | "bottle"
  | "jar"
  | "handleJug"
  | "bigJug"
  | "steel"
  | "tub";

export const COLD_SHAPE_SIZE: Record<
  ColdShape,
  { w: number; h: number; d: number }
> = {
  tray: { w: 0.19, h: 0.06, d: 0.26 },
  box: { w: 0.18, h: 0.12, d: 0.18 },
  smallBox: { w: 0.14, h: 0.08, d: 0.14 },
  can: { w: 0.1, h: 0.1, d: 0.1 },
  bottle: { w: 0.09, h: 0.24, d: 0.09 },
  jar: { w: 0.14, h: 0.26, d: 0.14 },
  handleJug: { w: 0.19, h: 0.28, d: 0.13 },
  bigJug: { w: 0.19, h: 0.3, d: 0.19 },
  steel: { w: 0.13, h: 0.24, d: 0.13 },
  tub: { w: 0.2, h: 0.12, d: 0.2 },
};

export type ColdSlot = {
  item: IngredientId;
  station: ColdStation;
  shape: ColdShape;
  shelf: number;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  hit: { w: number; h: number; d: number }; // vùng chạm vô hình: cả ô kệ, to hơn món để dễ chạm
};

export type ColdLayout = {
  fridge: {
    x: number;
    z: number;
    width: number;
    depth: number;
    height: number;
    plinth: number;
    shelfY: number[];
    innerTop: number;
    inner: { x0: number; x1: number; z0: number; z1: number };
    hinge: { left: number; right: number; z: number }; // hai cánh, bản lề ở hai mép ngoài
    doorOpenRad: number; // độ lớn góc mở mỗi cánh (cánh trái quay âm, cánh phải quay dương)
    door: { width: number; y0: number; y1: number; thickness: number };
  };
  freezer: {
    x: number;
    z: number;
    width: number;
    depth: number;
    height: number;
    floorY: number;
    wall: number;
    hingeZ: number;
    lidOpenRad: number;
    ledgeDepth: number; // gờ đặc phía trước (chỗ ly đứng), nắp chỉ phủ phần sau
  };
  items: ColdSlot[];
};

// Vùng cảnh ở Dễ chỉ ~390 × 209 px (khung nằm ngang): tủ rộng 3 tầng × 5 ô thay vì tủ hẹp 4 tầng,
// để mỗi ô kệ ~50 px. Chân máy nén cao 0.5 nên kệ dưới cùng ngang tầm camera.
const FRIDGE_X = -4.0;
const SHELF_Y = [0.55, 0.9, 1.25];
const COL_OFFSET_X = [-0.56, -0.28, 0, 0.28, 0.56];
const CELL_W = 0.28;
const CELL_H = 0.33; // khoảng giữa hai kệ (0.35) trừ chừa mép
const CELL_D = 0.3;
// Đặt gần mép trước kệ để camera nhìn chếch xuống không bị kệ trên che khuất.
const FRIDGE_ITEM_Z = -0.32;

const FREEZER_X = -2.875;
const FREEZER_Z = -0.05;
const FREEZER_FLOOR_Y = 0.7; // đáy cao để hộp kem lộ trên gờ trước khi camera nhìn gần ngang

function makeSlot(
  item: IngredientId,
  station: ColdStation,
  shape: ColdShape,
  shelf: number,
  x: number,
  y: number,
  z: number,
  hitW: number,
  hitH = CELL_H
): ColdSlot {
  const { w, h, d } = COLD_SHAPE_SIZE[shape];
  const hit = { w: Math.max(w, hitW), h: Math.max(h, hitH), d: CELL_D };
  return { item, station, shape, shelf, x, y, z, w, h, d, hit };
}

function fridgeSlot(
  item: IngredientId,
  shape: ColdShape,
  shelf: number,
  xOffset: number
): ColdSlot {
  return makeSlot(
    item,
    "tu_lanh",
    shape,
    shelf,
    FRIDGE_X + xOffset,
    SHELF_Y[shelf]!,
    FRIDGE_ITEM_Z,
    CELL_W
  );
}

export function coldLayout(): ColdLayout {
  return {
    fridge: {
      x: FRIDGE_X,
      z: -0.4,
      width: 1.5,
      depth: 0.6,
      height: 1.85,
      plinth: 0.5,
      shelfY: [...SHELF_Y],
      innerTop: 1.6,
      inner: { x0: -4.71, x1: -3.29, z0: -0.66, z1: -0.12 },
      hinge: { left: -4.75, right: -3.25, z: -0.1 },
      // Cánh phải mở quá 90° sẽ chắn ly trên gờ tủ đông.
      doorOpenRad: 1.65,
      door: { width: 0.75, y0: 0.52, y1: 1.63, thickness: 0.04 },
    },
    freezer: {
      x: FREEZER_X,
      z: FREEZER_Z,
      width: 0.65,
      depth: 1.0,
      height: COUNTER_Y,
      floorY: FREEZER_FLOOR_Y,
      wall: 0.04,
      hingeZ: -0.55,
      lidOpenRad: -1.75,
      ledgeDepth: 0.3,
    },
    items: [
      fridgeSlot("hat_sen", "tray", 0, COL_OFFSET_X[0]!),
      fridgeSlot("mut_nho", "tray", 0, COL_OFFSET_X[1]!),
      fridgeSlot("pudding_pho_mai", "tray", 0, COL_OFFSET_X[2]!),
      fridgeSlot("tep_cam", "tray", 0, COL_OFFSET_X[3]!),
      fridgeSlot("khoai_mon", "box", 0, COL_OFFSET_X[4]!),

      fridgeSlot("pudding_suong_sao", "smallBox", 1, COL_OFFSET_X[0]!),
      fridgeSlot("lat_chanh", "smallBox", 1, COL_OFFSET_X[1]!),
      fridgeSlot("sua_dac", "can", 1, COL_OFFSET_X[2]!),
      fridgeSlot("cot_nho", "bottle", 1, COL_OFFSET_X[3]!),
      fridgeSlot("kem_cheese", "steel", 1, COL_OFFSET_X[4]!),

      fridgeSlot("ca_phe", "bigJug", 2, COL_OFFSET_X[0]!),
      fridgeSlot("sua_tuoi", "handleJug", 2, COL_OFFSET_X[1]!),
      fridgeSlot("chanh_day", "jar", 2, COL_OFFSET_X[2]!),
      fridgeSlot("nuoc_cam", "jar", 2, COL_OFFSET_X[3]!),

      makeSlot(
        "kem_vani",
        "tu_dong",
        "tub",
        -1,
        FREEZER_X,
        FREEZER_FLOOR_Y,
        -0.2,
        0.4,
        // Không cao quá miệng tủ: vùng chạm lòi trên nắp sẽ bắt chạm trước nắp đang đóng.
        0.9 - FREEZER_FLOOR_Y
      ),
    ],
  };
}
