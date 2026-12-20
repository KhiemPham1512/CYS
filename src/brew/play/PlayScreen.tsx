// Màn chơi một ca. Bản giữ chỗ; phiên G13a thay phần thân, giữ nguyên tên và props.
import { View } from "react-native";
import { Text } from "../../ui/Text";
import type { IngredientId } from "../../recipes/ingredients";
import type { GameSetup, ShiftResult } from "../engine/types";

export function PlayScreen(_props: {
  setup: GameSetup;
  toppingLayout: IngredientId[];
  onEnd: (result: ShiftResult) => void;
  onQuit: () => void;
}) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
      <Text>Màn chơi: chưa có</Text>
    </View>
  );
}
