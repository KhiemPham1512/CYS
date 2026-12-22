// Danh sách dụng cụ bàn pha chế, ánh xạ GameAction, điều kiện bật/tắt và cảnh báo khách mới.
import type { GameAction, GameState } from "../engine/types";
import { quickAdd } from "./zones/logic";

export type ToolId = "lidFlat" | "lidCheese" | "pad" | "box";

export type ToolItem = {
  id: ToolId;
  label: string;
  a11y: string;
};

export const TOOLS: readonly ToolItem[] = [
  { id: "lidFlat", label: "Nắp bằng", a11y: "Đậy nắp bằng" },
  { id: "lidCheese", label: "Nắp cheese", a11y: "Đậy nắp cheese" },
  { id: "pad", label: "Tấm lót", a11y: "Lấy tấm lót" },
  { id: "box", label: "Hộp riêng", a11y: "Lấy hộp đựng topping riêng" },
];

export function toolAction(
  state: GameState,
  id: ToolId
): GameAction | undefined {
  switch (id) {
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
  if (!cup || cup.sealed) return false;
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
