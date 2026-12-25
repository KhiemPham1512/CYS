// Dựng dữ liệu vào một ca từ những gì đã tải (thuần, để test).
import type { IngredientId } from "../../recipes/ingredients";
import type { Recipe, ToppingDose } from "../../recipes/types";
import { ROSTER } from "../characters/roster";
import { DIFFICULTY } from "../engine/config";
import type { Difficulty, GameSetup, MusicTrack } from "../engine/types";

export function buildSetup(
  difficulty: Difficulty,
  data: { recipes: Recipe[]; toppingDoses: ToppingDose[] },
  toppingLayout: IngredientId[],
  seed: number
): GameSetup {
  return {
    config: DIFFICULTY[difficulty],
    recipes: data.recipes,
    toppingDoses: data.toppingDoses,
    characterIds: {
      regular: ROSTER.filter((c) => !c.special).map((c) => c.id),
      special: ROSTER.filter((c) => c.special).map((c) => c.id),
    },
    seed,
    toppingLayout,
  };
}

export function swapTiles(
  layout: IngredientId[],
  i: number,
  j: number
): IngredientId[] {
  const out = [...layout];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

export const PLAY_TRACKS: MusicTrack[] = [
  "splash",
  "lofi",
  "vpop",
  "fantasyMeadow",
  "fantasyEast",
  "fantasyJapan",
  "synthSpace",
  "jpopFast",
  "jpopGroove",
  "jpopBallad",
  "vpopEdm",
  "vpopBolero",
  "vpopChill",
];
export function pickTrack(
  last: MusicTrack | null,
  random: () => number = Math.random
): MusicTrack {
  const others = PLAY_TRACKS.filter((t) => t !== last);
  return others[Math.floor(random() * others.length)];
}
