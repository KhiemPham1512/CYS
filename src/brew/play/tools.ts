// Danh sách dụng cụ bàn pha chế, ánh xạ GameAction, điều kiện bật/tắt và cảnh báo khách mới.
import type { GameAction, GameState } from "../engine/types";
import { quickAdd } from "./zones/logic";

export type ToolId =
  "stir" | "shake" | "muddle" | "lidFlat" | "lidCheese" | "pad" | "box";

export type ToolItem = {
  id: ToolId;
  label: string;
  a11y: string;
  hold: boolean;
};

export const TOOLS: readonly ToolItem[] = [
  { id: "stir", label: "Khuấy", a11y: "Khuấy ly đang chọn", hold: true },
  { id: "shake", label: "Lắc", a11y: "Lắc ly đang chọn", hold: true },
  { id: "muddle", label: "Dầm", a11y: "Dầm nguyên liệu trong ly", hold: true },
  { id: "lidFlat", label: "Nắp bằng", a11y: "Đậy nắp bằng", hold: false },
  {
    id: "lidCheese",
    label: "Nắp cheese",
    a11y: "Đậy nắp cheese",
    hold: false,
  },
  { id: "pad", label: "Tấm lót", a11y: "Lấy tấm lót", hold: false },
  {
    id: "box",
    label: "Hộp riêng",
    a11y: "Lấy hộp đựng topping riêng",
    hold: false,
  },
];

export function toolAction(
  state: GameState,
  id: ToolId
): GameAction | undefined {
  switch (id) {
    case "stir":
      return { type: "stir", into: "cup" };
    case "shake":
      return { type: "shake" };
    case "muddle":
      return { type: "muddle" };
    case "lidFlat":
      return { type: "lid", lid: "bang" };
    case "lidCheese":
      return { type: "lid", lid: "cheese" };
    case "pad":
      return quickAdd(state, "tam_lot");
    case "box":
      return quickAdd(state, "hop_topping");
  }
}

export function toolEnabled(state: GameState, id: ToolId): boolean {
  const cup = state.cups.find((k) => k.id === state.selectedCupId);
  if (!cup) return false;
  // Khớp luật lõi: ly đã ép màng chỉ còn thao tác lắc được.
  if (cup.sealed && id !== "shake") return false;
  return toolAction(state, id) !== undefined;
}

export function orderAlerts(state: GameState): string[] {
  return state.customers
    .filter(
      (c) =>
        c.state === "ordering" &&
        state.orders.some((o) => o.id === c.orderId && !o.labelPrinted)
    )
    .map((c) => c.id);
}
