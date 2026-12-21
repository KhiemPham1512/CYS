import type { IngredientId } from "../../recipes/ingredients";
import type { GameAction, GameState } from "../engine/types";

/** Props chung của mỗi khu quầy (G13b làm khu, G13a ghép vào màn chơi). */
export type ZoneProps = {
  state: GameState;
  dispatch: (a: GameAction) => void;
  toppingLayout: IngredientId[]; // 9 khay theo Cài đặt của Chi nhánh
  width: number;
  height: number;
};
