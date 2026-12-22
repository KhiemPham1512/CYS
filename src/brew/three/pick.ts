// Ánh xạ vật chạm trên Bàn đá 3D sang GameAction và Panel của ItemSheet.
// Tách thuần TS (không React/Three) để test thẳng với reducer của lõi game.
import {
  DEFAULT_TOPPING_LAYOUT,
  INGREDIENTS,
  type IngredientId,
} from "../../recipes/ingredients";
import type { Size } from "../../recipes/types";
import { doorFor, TEA_DOOR_PAIR, type TeaDoor } from "../engine/game";
import type { DoorId, GameAction, GameState } from "../engine/types";
import type { Panel } from "../play/zones/ItemSheet";
import { itemsAt, slotItems, STATION_DOORS } from "../play/zones/logic";

// Kiểm tra trực tiếp trên state để giữ pick.ts thuần TS, tránh kéo react-native từ DoorControl.tsx khi chạy test.
const isOpen = (s: GameState, door: DoorId) => s.openDoors[door] !== undefined;

export type PickTarget =
  | { kind: "tray"; index: number }
  | { kind: "station"; station: "ngan_sot" | "thung_da" }
  | { kind: "cupStack"; size: Size }
  | { kind: "socola" }
  | { kind: "door"; station: ColdStation } // cửa tủ lạnh / nắp tủ đông
  | { kind: "teaDoor"; door: TeaDoor } // cánh kính kéo của tủ trà
  | { kind: "item"; item: IngredientId } // món trên kệ tủ, bình trà
  | { kind: "pitcher" } // ca trà: khuấy ca, đổ vào ly
  | { kind: "sealer" }; // máy ép miệng ly

export type ColdStation = "tu_lanh" | "tu_dong";
export type { TeaDoor };
const isTeaDoor = (d?: DoorId): d is TeaDoor =>
  d === "cua_tu_tra_trai" || d === "cua_tu_tra_phai";

export type PickResult = {
  actions: GameAction[];
  panel?: Panel & { key: string };
  needTem?: true;
  toggle?: ColdStation | TeaDoor; // Dễ/Vừa: cửa mở cục bộ ở Counter3D, không qua lõi
  openLocal?: TeaDoor; // Dễ/Vừa: chạm thùng trà thì mở cục bộ cánh của nó
  shut?: TeaDoor; // Dễ/Vừa: khép cục bộ cánh kia khi toggle/openLocal làm cánh này mở
  lift?: IngredientId; // món nhấc lên + tên hiện ~1 giây
  tea?: IngredientId; // chạm thùng trà: cầm ca lên tay thay vì mở bảng chọn lượng
  pitcher?: true; // chạm ca trà chung: thao tác trực tiếp, không mở bảng
};

const STATION_TITLE: Record<"ngan_sot" | "thung_da", string> = {
  ngan_sot: "Ngăn sốt",
  thung_da: "Ngăn đá",
};

function targetDoor(t: PickTarget): { key: string; door?: DoorId } | undefined {
  if (t.kind === "tray") {
    return { key: `khay${t.index}`, door: `nap_khay_${t.index}` };
  }
  if (t.kind === "station") {
    const door = STATION_DOORS[t.station];
    return door ? { key: t.station, door } : { key: t.station };
  }
  return undefined;
}

function doorActions(state: GameState, door?: DoorId): GameAction[] {
  // Chỉ tự gửi action mở khi độ khó bắt quản lý cửa và cửa đang đóng.
  if (!door || !state.config.manualDoors || isOpen(state, door)) return [];
  return [{ type: "door", door, open: true }]; // lõi tự khép cánh kia của tủ trà
}

export function pickAction(
  t: PickTarget,
  state: GameState,
  toppingLayout: readonly IngredientId[] = DEFAULT_TOPPING_LAYOUT,
  temOrderId?: string
): PickResult {
  if (t.kind === "cupStack") {
    return temOrderId
      ? { actions: [{ type: "takeCup", size: t.size, orderId: temOrderId }] }
      : { actions: [], needTem: true };
  }
  if (t.kind === "door") {
    const door = STATION_DOORS[t.station];
    if (!state.config.manualDoors || !door) {
      return { actions: [], toggle: t.station };
    }
    return { actions: [{ type: "door", door, open: !isOpen(state, door) }] };
  }
  if (t.kind === "teaDoor") {
    if (!state.config.manualDoors) {
      return { actions: [], toggle: t.door, shut: TEA_DOOR_PAIR[t.door] };
    }
    return isOpen(state, t.door)
      ? { actions: [{ type: "door", door: t.door, open: false }] }
      : { actions: doorActions(state, t.door) };
  }
  if (t.kind === "item") {
    const door = doorFor(state, t.item);
    const local =
      isTeaDoor(door) && !state.config.manualDoors
        ? { openLocal: door, shut: TEA_DOOR_PAIR[door] }
        : {};
    // Thùng trà dùng thao tác tay trực tiếp với ca, chỉ giữ việc mở cửa tủ.
    if (INGREDIENTS[t.item].kind === "tea") {
      return { ...local, actions: doorActions(state, door), tea: t.item };
    }
    return {
      ...local,
      actions: doorActions(state, door),
      panel: {
        key: `mon_${t.item}`,
        title: INGREDIENTS[t.item].name,
        items: [t.item],
        ...(door ? { door } : {}),
      },
      lift: t.item,
    };
  }
  if (t.kind === "pitcher") {
    return { actions: [], pitcher: true };
  }
  if (t.kind === "sealer") return { actions: [{ type: "seal" }] };
  if (t.kind === "socola") {
    return {
      actions: [],
      panel: {
        key: "socola",
        title: INGREDIENTS.sot_socola.name,
        items: ["sot_socola"],
      },
    };
  }
  if (t.kind === "tray") {
    const item =
      toppingLayout[t.index] ?? DEFAULT_TOPPING_LAYOUT[t.index] ?? "thach_dua";
    const door: DoorId = `nap_khay_${t.index}`;
    return {
      actions: doorActions(state, door),
      panel: {
        key: `khay${t.index}`,
        title: INGREDIENTS[item].name,
        items: slotItems(item),
        door,
      },
    };
  }
  const door = STATION_DOORS[t.station];
  return {
    actions: doorActions(state, door),
    panel: {
      key: t.station,
      title: STATION_TITLE[t.station],
      items: itemsAt(t.station),
      ...(door ? { door } : {}),
    },
  };
}

/** Nguyên liệu tương ứng khi giữ ngón tay trên vật (trả undefined nếu không gắn 1 món). */
export function targetItem(
  t: PickTarget,
  layout: readonly IngredientId[] = DEFAULT_TOPPING_LAYOUT
): IngredientId | undefined {
  if (t.kind === "item") return t.item;
  if (t.kind === "tray") {
    return layout[t.index] ?? DEFAULT_TOPPING_LAYOUT[t.index];
  }
  if (t.kind === "socola") return "sot_socola";
  return undefined;
}

/** Nắp/cửa đang mở để vẽ góc mở 3D: theo openDoors khi manualDoors; tự động thì theo panel đang mở (khay, ngăn) hoặc localOpen (cửa tủ). */
/**
 * Cánh mà một lần chạm vào tấm kính đóng nhắm tới. Cánh đã mở thì trượt chồng lên cánh này,
 * nên chạm vào chồng kính là khép cánh đang mở lại (user 22/12: mở được mà không đóng được).
 */
export function glassTapDoor(
  door: TeaDoor,
  isOpen: (d: TeaDoor) => boolean
): TeaDoor {
  const other = TEA_DOOR_PAIR[door];
  return isOpen(other) ? other : door;
}

export function isTargetOpen(
  t: PickTarget,
  state: GameState,
  panelKey?: string,
  localOpen?: ReadonlySet<string>
): boolean {
  if (t.kind === "item") return false;
  if (t.kind === "teaDoor") {
    return state.config.manualDoors
      ? isOpen(state, t.door)
      : localOpen?.has(t.door) === true;
  }
  if (t.kind === "door") {
    const door = STATION_DOORS[t.station];
    return state.config.manualDoors
      ? door !== undefined && isOpen(state, door)
      : localOpen?.has(t.station) === true;
  }
  const info = targetDoor(t);
  if (!info) return false;
  if (state.config.manualDoors) {
    return info.door !== undefined && isOpen(state, info.door);
  }
  return panelKey === info.key;
}

/** Một vật trong cảnh (khớp THREE.Object3D) đủ để tìm PickTarget mà không phải import three. */
export type PickNode = {
  userData: { pick?: unknown; block?: unknown };
  parent: PickNode | null;
};

/**
 * Điểm trúng của tia (gần → xa) → vật được chọn. Vật không có pick thì tia đi xuyên (vách mỏng, kệ kính);
 * vật thuộc nhóm `block` (vỏ tủ đặc, gờ tủ đông) chặn tia để vùng chạm vô hình phía sau không bắt nhầm.
 */
export function pickFromHits(
  objects: readonly PickNode[]
): PickTarget | undefined {
  for (const obj of objects) {
    for (let cur: PickNode | null = obj; cur; cur = cur.parent) {
      if (cur.userData.pick) return cur.userData.pick as PickTarget;
      if (cur.userData.block) return undefined;
    }
  }
  return undefined;
}
