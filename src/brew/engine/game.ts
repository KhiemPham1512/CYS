// Lõi game. Bản giữ chỗ (không chạy luật nào); phiên G5 thay phần thân + test, giữ nguyên chữ ký.
import type { ResolvedStep } from "../../recipes/types";
import type { GameAction, GameSetup, GameState } from "./types";

export function createGame(setup: GameSetup): GameState {
  return {
    config: setup.config,
    seed: setup.seed,
    now: 0,
    paused: false,
    over: false,
    score: 0,
    served: 0,
    mistakes: 0,
    customers: [],
    orders: [],
    cups: [],
    openDoors: {},
    deck: setup.recipes.map((r) => r.id),
    events: [],
  };
}

export function reduce(state: GameState, _action: GameAction): GameState {
  return { ...state, events: [] };
}

/** Bước kế tiếp người chơi cần làm trên ly (để Dễ làm sáng bước, Vừa hiện vạch đích). */
export function nextStep(
  _state: GameState,
  _cupId: string
): ResolvedStep | undefined {
  return undefined;
}
