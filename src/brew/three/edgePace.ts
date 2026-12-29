const MIN_FPS = 45;
const SETTLE_S = 3;
const SLOW_S = 4;
const LONGEST_FRAME_S = 0.1;

export type Pace = { age: number; slow: number; off: boolean };
export const START_PACE: Pace = { age: 0, slow: 0, off: false };

export function nextPace({ age, slow, off }: Pace, frameS: number): Pace {
  const dt = Math.min(frameS, LONGEST_FRAME_S);
  const lived = age + dt;
  const lag =
    lived > SETTLE_S ? Math.max(0, slow + (dt > 1 / MIN_FPS ? dt : -dt)) : slow;
  return { age: lived, slow: lag, off: off || lag > SLOW_S };
}

export type NativeContext = { endFrameEXP?: () => void };
const skipFrame = () => undefined;

export function holdFrameEnd(context: NativeContext, draw: () => void) {
  const endFrame = context.endFrameEXP;
  if (endFrame) context.endFrameEXP = skipFrame;
  try {
    draw();
  } finally {
    if (endFrame) context.endFrameEXP = endFrame;
  }
}
