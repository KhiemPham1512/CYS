// Bản nháp của một lần reduce: reducer chép nông GameState rồi các hàm ở đây sửa bản chép
// (thay phần tử mảng bằng object mới, không sửa object cũ) nên state đầu vào không đổi.
import { POINTS } from "./config";
import type { Rng } from "./rng";
import type { GameEvent, GameState, PenaltyReason } from "./types";

export type Ctx = { s: GameState; rng: Rng };

export function emit(c: Ctx, ...events: GameEvent[]) {
  c.s.events.push(...events);
}

export function newId(c: Ctx, prefix: string): string {
  const n = c.s.nextId ?? 1;
  c.s.nextId = n + 1;
  return `${prefix}${n}`;
}

export function penalize(c: Ctx, reason: PenaltyReason, cupId?: string) {
  const points =
    reason === "peek" ? c.s.config.peekPenalty : POINTS.penalty[reason];
  c.s.score -= points;
  emit(c, { type: "penalty", points, reason, cupId });
  if (reason === "peek") return;
  c.s.mistakes++;
  emit(c, { type: "sfx", name: "wrong" }, { type: "vibrate" });
}

/** Bỏ ly khỏi khay; ly đang chọn bị bỏ thì chọn ly còn lại đầu tiên. */
export function removeCup(c: Ctx, cupId: string) {
  c.s.cups = c.s.cups.filter((k) => k.id !== cupId);
  if (c.s.selectedCupId === cupId) c.s.selectedCupId = c.s.cups[0]?.id;
}
