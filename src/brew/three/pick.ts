import {
  DEFAULT_TOPPING_LAYOUT,
  INGREDIENTS,
  type IngredientId,
} from "../../recipes/ingredients";
import type { Size } from "../../recipes/types";
import { doorFor, TEA_DOOR_PAIR, type TeaDoor } from "../engine/game";
import type { DoorId, GameAction, GameState } from "../engine/types";
import { bottleFor, isLiquid, type CupCc } from "../play/measure";
import { isScoop, planFor, STATION_DOORS } from "../play/zones/logic";
import type { ZoomItem } from "../play/zoom";

const isOpen = (s: GameState, door: DoorId) => s.openDoors[door] !== undefined;

export type PickTarget =
  | { kind: "tray"; index: number }
  | { kind: "trayLid"; index: number }
  | { kind: "pearl"; item: IngredientId }
  | { kind: "pearlLid"; item: IngredientId }
  | { kind: "station"; station: "ngan_sot" | "thung_da" }
  | { kind: "iceLid" }
  | { kind: "cupStack"; size: Size }
  | { kind: "cupRack" }
  | { kind: "socola" }
  | { kind: "door"; station: ColdStation } // cửa tủ lạnh / nắp tủ đông
  | { kind: "teaDoor"; door: TeaDoor } // cánh kính kéo của tủ trà
  | { kind: "item"; item: IngredientId } // món trên kệ tủ, bình trà
  | { kind: "pitcher" } // ca trà: khuấy ca, đổ vào ly
  | { kind: "sealer" }; // máy ép miệng ly

export type ColdStation = "tu_lanh" | "tu_dong";
export type { TeaDoor };
type LocalKey =
  | ColdStation
  | TeaDoor
  | `khay${number}`
  | `nap_ban_${IngredientId}`
  | "thung_da"
  | "ngan_sot";
const isTeaDoor = (d?: DoorId): d is TeaDoor =>
  d === "cua_tu_tra_trai" || d === "cua_tu_tra_phai";

export type PickResult = {
  actions: GameAction[];
  needTem?: true;
  toggle?: LocalKey; // Dễ/Vừa: cửa mở cục bộ ở Counter3D, không qua lõi
  openLocal?: LocalKey; // Dễ/Vừa: chạm vật cần mở nắp/cánh trước thì mở cục bộ
  shut?: TeaDoor; // Dễ/Vừa: khép cục bộ cánh kia khi toggle/openLocal làm cánh này mở
  lift?: IngredientId; // món nhấc lên + tên hiện ~1 giây
  tea?: IngredientId; // chạm thùng trà: cầm ca lên tay thay vì mở bảng chọn lượng
  bottle?: IngredientId;
  rack?: true;
  pitcher?: true; // chạm ca trà chung: thao tác trực tiếp, không mở bảng
  scoop?: { item: IngredientId; ready: boolean };
  ice?: { ready: boolean };
  zoom?: ZoomItem;
};

const isZoomItem = (item: IngredientId): item is ZoomItem =>
  item === "kem_vani" || item === "khoai_mon" || item === "kem_cheese";

function doorActions(state: GameState, door?: DoorId): GameAction[] {
  // Chỉ tự gửi action mở khi độ khó bắt quản lý cửa và cửa đang đóng.
  if (!door || !state.config.manualDoors || isOpen(state, door)) return [];
  return [{ type: "door", door, open: true }]; // lõi tự khép cánh kia của tủ trà
}

function lidScoop(
  state: GameState,
  item: IngredientId,
  door: DoorId,
  key: LocalKey,
  open: boolean
): PickResult {
  if (open) return { actions: [], scoop: { item, ready: true } };
  const scoop = { item, ready: false };
  return state.config.manualDoors
    ? { actions: doorActions(state, door), scoop }
    : { actions: [], openLocal: key, scoop };
}

export function pickAction(
  t: PickTarget,
  state: GameState,
  toppingLayout: readonly IngredientId[] = DEFAULT_TOPPING_LAYOUT,
  temOrderId?: string,
  localOpen?: ReadonlySet<string>,
  heldCup?: CupCc
): PickResult {
  if (t.kind === "cupStack") {
    return temOrderId
      ? { actions: [{ type: "takeCup", size: t.size, orderId: temOrderId }] }
      : { actions: [], needTem: true };
  }
  if (t.kind === "cupRack") {
    return { actions: [], rack: true };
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
  if (t.kind === "trayLid" || t.kind === "iceLid" || t.kind === "pearlLid") {
    if (!state.config.manualDoors) return { actions: [] };
    const door: DoorId =
      t.kind === "trayLid"
        ? `nap_khay_${t.index}`
        : t.kind === "pearlLid"
          ? `nap_ban_${t.item}`
          : "cua_tu_da";
    return isOpen(state, door)
      ? { actions: [{ type: "door", door, open: false }] }
      : { actions: [] };
  }
  if (t.kind === "item") {
    const door = doorFor(state, t.item);
    const local: Pick<PickResult, "openLocal" | "shut"> = !state.config
      .manualDoors
      ? isTeaDoor(door)
        ? { openLocal: door, shut: TEA_DOOR_PAIR[door] }
        : door === "cua_ngan_sot"
          ? { openLocal: "ngan_sot" }
          : {}
      : {};
    // Thùng trà dùng thao tác tay trực tiếp với ca, chỉ giữ việc mở cửa tủ.
    if (INGREDIENTS[t.item].kind === "tea") {
      return { ...local, actions: doorActions(state, door), tea: t.item };
    }
    if (bottleFor(state, t.item)) {
      return {
        ...local,
        actions: doorActions(state, door),
        bottle: t.item,
        lift: t.item,
      };
    }
    // Nước lọc không tính theo cc thì dùng chung thao tác múc/rót trực tiếp như trà.
    if (
      t.item === "nuoc_loc" ||
      (isLiquid(t.item) && planFor(state, t.item).unit === "mark")
    ) {
      return { ...local, actions: doorActions(state, door), tea: t.item };
    }
    if (INGREDIENTS[t.item].station === "tu_lanh" && isScoop(t.item)) {
      return {
        ...local,
        actions: doorActions(state, door),
        scoop: { item: t.item, ready: false },
        lift: t.item,
      };
    }
    if (isZoomItem(t.item)) {
      return {
        ...local,
        actions: doorActions(state, door),
        zoom: t.item,
        lift: t.item,
      };
    }
    return { ...local, actions: doorActions(state, door), lift: t.item };
  }
  if (t.kind === "pitcher") {
    return { actions: [], pitcher: true };
  }
  if (t.kind === "sealer") return { actions: [{ type: "seal" }] };
  if (t.kind === "socola") {
    return pickAction(
      { kind: "item", item: "sot_socola" },
      state,
      toppingLayout,
      temOrderId,
      localOpen,
      heldCup
    );
  }
  if (t.kind === "pearl") {
    const door = `nap_ban_${t.item}` as const;
    return lidScoop(
      state,
      t.item,
      door,
      door,
      isTargetOpen(t, state, localOpen)
    );
  }
  if (t.kind === "tray") {
    const item =
      toppingLayout[t.index] ?? DEFAULT_TOPPING_LAYOUT[t.index] ?? "thach_dua";
    const open = isTargetOpen(t, state, localOpen);
    if (open && item === "dao_mieng" && heldCup !== undefined) {
      return { actions: [], bottle: "nuoc_dao" };
    }
    return lidScoop(state, item, `nap_khay_${t.index}`, `khay${t.index}`, open);
  }
  if (t.station === "thung_da") {
    const door: DoorId = "cua_tu_da";
    const open = isTargetOpen(t, state, localOpen);
    if (open) return { actions: [], ice: { ready: true } };
    return state.config.manualDoors
      ? { actions: doorActions(state, door), ice: { ready: false } }
      : { actions: [], openLocal: "thung_da", ice: { ready: false } };
  }
  if (!state.config.manualDoors) {
    return { actions: [], toggle: "ngan_sot" };
  }
  return {
    actions: [
      {
        type: "door",
        door: "cua_ngan_sot",
        open: !isOpen(state, "cua_ngan_sot"),
      },
    ],
  };
}

/** Nguyên liệu tương ứng khi giữ ngón tay trên vật (trả undefined nếu không gắn 1 món). */
export function targetItem(
  t: PickTarget,
  layout: readonly IngredientId[] = DEFAULT_TOPPING_LAYOUT
): IngredientId | undefined {
  if (t.kind === "item" || t.kind === "pearl") return t.item;
  if (t.kind === "tray") {
    return layout[t.index] ?? DEFAULT_TOPPING_LAYOUT[t.index];
  }
  if (t.kind === "socola") return "sot_socola";
  return undefined;
}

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
  localOpen?: ReadonlySet<string>
): boolean {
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
  if (t.kind === "tray") {
    return state.config.manualDoors
      ? isOpen(state, `nap_khay_${t.index}`)
      : localOpen?.has(`khay${t.index}`) === true;
  }
  if (t.kind === "pearl") {
    const door = `nap_ban_${t.item}` as const;
    return state.config.manualDoors
      ? isOpen(state, door)
      : localOpen?.has(door) === true;
  }
  if (t.kind === "station") {
    const door = STATION_DOORS[t.station];
    return state.config.manualDoors
      ? door !== undefined && isOpen(state, door)
      : localOpen?.has(t.station) === true;
  }
  return false;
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
export const bodyData = (open: boolean, door: PickTarget) =>
  open ? { pick: door } : { block: true };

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
