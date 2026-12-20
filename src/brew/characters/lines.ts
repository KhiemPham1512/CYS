// Thoại của khách. Bản giữ chỗ dùng chung một bộ câu; phiên G8 viết riêng cho từng khách (skill antislop-copywriting).
import type { Lines } from "./types";

export const DEFAULT_LINES: Lines = {
  arrive: ["Chào em"],
  order: ["Cho mình một {mon} nha"],
  waitLong: ["Lâu vậy em?"],
  happy: ["Cảm ơn nha"],
  wrong: ["Hình như sai rồi em"],
  leave: ["Thôi mình đi"],
};

export const LINES: Record<string, Lines> = {};
