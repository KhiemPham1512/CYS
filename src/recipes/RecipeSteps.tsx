// Danh sách bước của một món cho một lựa chọn (dùng ở Sổ công thức và thẻ công thức trong game).
// Bản giữ chỗ; phiên G11 thay phần thân, giữ nguyên tên và props.
import { View } from "react-native";
import { Text } from "../ui/Text";
import { describeStep, resolveRecipe } from "./resolve";
import type { DrinkOptions, Recipe, ToppingDose } from "./types";

export function RecipeSteps({
  recipe,
  options,
  doses,
  compact = false,
}: {
  recipe: Recipe;
  options: DrinkOptions;
  doses: ToppingDose[];
  compact?: boolean;
}) {
  const steps = resolveRecipe(recipe, options, doses);
  return (
    <View>
      {steps.map((s, i) => (
        <Text key={i} style={compact ? { fontSize: 13 } : undefined}>
          {i + 1}. {describeStep(s)}
        </Text>
      ))}
    </View>
  );
}
