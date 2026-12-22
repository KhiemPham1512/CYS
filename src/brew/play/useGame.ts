// Vòng lặp một ca: createGame + reduce, tick đều ~100 ms (dừng khi tạm dừng / app ra nền),
// đọc state.events sau mỗi action → âm thanh, rung, bong bóng thoại. Phần thuần ở feed.ts.
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { playSfx } from "../audio";
import { createGame, reduce, shiftResult } from "../engine/game";
import type {
  GameAction,
  GameSetup,
  GameState,
  ShiftResult,
} from "../engine/types";
import {
  clampTick,
  liveBubbles,
  needsRender,
  readEvents,
  type Bubbles,
} from "./feed";

const TICK_MS = 100;
const END_DELAY_MS = 1_500; // hết ca: đứng lại một chút cho người chơi thấy "Hết ca"

/** Hiệu ứng một lần: đổi `key` mỗi khi có lỗi/điểm để thành phần chạy lại hoạt ảnh. */
export type Flash = { key: number; delta: number; shake: boolean };

export function useGame(
  setup: GameSetup,
  opts: {
    onEnd: (r: ShiftResult) => void;
    onVibrate?: () => void;
    frozen?: boolean; // đang ở màn phóng to: đồng hồ ca đứng, thao tác pha vẫn nhận
  }
) {
  const [state, setState] = useState<GameState>(() => createGame(setup));
  const [bubbles, setBubbles] = useState<Bubbles>({});
  const [flash, setFlash] = useState<Flash>({ key: 0, delta: 0, shake: false });
  const ref = useRef(state); // state mới nhất (tick không vẽ lại lần nào cũng đọc được)
  const shown = useRef(state); // state đã vẽ gần nhất
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const dispatch = useCallback((a: GameAction) => {
    const next = reduce(ref.current, a);
    ref.current = next;
    if (next.events.length) {
      const f = readEvents(next, Math.random);
      f.sfx.forEach(playSfx);
      if (f.vibrate) optsRef.current.onVibrate?.();
      if (f.delta || f.shake)
        setFlash((x) => ({ key: x.key + 1, delta: f.delta, shake: f.shake }));
      if (Object.keys(f.bubbles).length)
        setBubbles((b) => ({ ...b, ...f.bubbles }));
    }
    if (needsRender(shown.current, next, shown.current.now)) {
      shown.current = next;
      setState(next);
      setBubbles((b) => liveBubbles(b, next.now));
    }
  }, []);

  const running = !state.paused && !state.over && !opts.frozen;
  useEffect(() => {
    if (!running) return;
    let last = Date.now();
    const id = setInterval(() => {
      const t = Date.now();
      dispatch({ type: "tick", ms: clampTick(t - last) });
      last = t;
    }, TICK_MS);
    return () => clearInterval(id);
  }, [running, dispatch]);

  // App ra nền thì tạm dừng (spec §5.1); quay lại vẫn dừng, người chơi bấm Tiếp tục.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") dispatch({ type: "pause" });
    });
    return () => sub.remove();
  }, [dispatch]);

  useEffect(() => {
    if (!state.over) return;
    const t = setTimeout(
      () => optsRef.current.onEnd(shiftResult(ref.current)),
      END_DELAY_MS
    );
    return () => clearTimeout(t);
  }, [state.over]);

  return { state, dispatch, bubbles, flash };
}
