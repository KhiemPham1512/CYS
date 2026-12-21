// Danh sách bước của một món cho một lựa chọn (dùng ở Sổ công thức và thẻ công thức trong game).
import { View } from "react-native";
import { IngredientIcon } from "../brew/art";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Text } from "../ui/Text";
import type { IngredientId } from "./ingredients";
import { describeStep, resolveRecipe } from "./resolve";
import type { DrinkOptions, Recipe, ResolvedStep, ToppingDose } from "./types";

// Bước cho đá không ghi nguyên liệu: vẫn hiện hình đá cho dễ nhận.
const iconOf = (s: ResolvedStep): IngredientId | undefined =>
  s.item ?? (s.kind === "ice" ? "da" : undefined);

export function RecipeSteps({
  recipe,
  options,
  doses,
  compact = false,
  current,
}: {
  recipe: Recipe;
  options: DrinkOptions;
  doses: ToppingDose[];
  compact?: boolean;
  /** Chỉ số bước đang làm (thẻ công thức trong game): bước này nổi lên, bước trước mờ đi. */
  current?: number;
}) {
  const steps = resolveRecipe(recipe, options, doses);
  const icon = compact ? 24 : 30;
  return (
    <View style={compact ? styles.listCompact : styles.list}>
      {steps.map((s, i) => {
        const id = iconOf(s);
        const done = current !== undefined && i < current;
        const now = current === i;
        return (
          <View
            key={i}
            style={[
              styles.row,
              compact && styles.rowCompact,
              now && styles.rowNow,
              done && styles.rowDone,
            ]}
          >
            <Text style={[styles.num, compact && styles.numCompact]}>
              {i + 1}
            </Text>
            <View style={{ width: icon, height: icon }}>
              {id && <IngredientIcon id={id} size={icon} />}
            </View>
            <View style={styles.body}>
              <Text style={[styles.text, compact && styles.textCompact]}>
                {describeStep(s, options)}
              </Text>
              {s.note && !compact ? (
                <Text style={styles.note}>{s.note}</Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  list: { gap: 2 },
  listCompact: { gap: 0 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 5,
    paddingHorizontal: 4,
    borderRadius: 8,
  },
  rowCompact: { gap: 8, paddingVertical: 4, paddingHorizontal: 6 },
  rowNow: { backgroundColor: c.accentSoft },
  rowDone: { opacity: 0.45 },
  num: {
    width: 22,
    textAlign: "right",
    fontSize: 16,
    fontWeight: "700",
    color: c.accentDeep,
  },
  numCompact: { width: 16, fontSize: 13 },
  body: { flex: 1, gap: 2 },
  text: { fontSize: 16, color: c.ink, lineHeight: 22 },
  textCompact: { fontSize: 13, lineHeight: 18 },
  note: { fontSize: 13, color: c.muted, lineHeight: 18 },
}));
