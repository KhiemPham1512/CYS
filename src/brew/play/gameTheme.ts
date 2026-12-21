// Bảng màu và font cho màn chơi 3D (đã kiểm tương phản WCAG trên nền sáng và mặt nút).
import { fontFamily } from "../../ui/motion";

export const GAME = {
  bg: "#FFF7EC",
  surface: "#FFFFFF",
  ink: "#2B2340",
  muted: "#5E5674", // tương phản ~6.5:1 trên GAME.bg
  line: "#EADFCF",
  mint: "#3FBFA0",
  mango: "#F5B82E",
  grape: "#8E6CD8",
} as const;

// Màu nút phân nhóm hành động: chữ/icon trắng trên take/discard/view (>= 4.6:1), ink trên tool (7.8:1).
export const ACTION = {
  take: "#237A44",
  discard: "#D23F33",
  view: "#6F7480",
  tool: "#F2B01E",
} as const;

export type ActionKind = keyof typeof ACTION;

export const GAME_FONT = {
  semi: fontFamily.gameSemi,
  bold: fontFamily.gameBold,
} as const;
