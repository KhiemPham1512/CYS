// RNG xác định (mulberry32): trạng thái là một số uint32 lưu trong GameState.seed.

export type Rng = { seed: number; next(): number };

export function makeRng(seed: number): Rng {
  const rng: Rng = {
    seed: seed >>> 0,
    next() {
      rng.seed = (rng.seed + 0x6d2b79f5) >>> 0;
      let t = rng.seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
  return rng;
}

export function pick<T>(rng: Rng, xs: readonly T[]): T {
  return xs[Math.floor(rng.next() * xs.length)];
}

export function shuffle<T>(rng: Rng, xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
