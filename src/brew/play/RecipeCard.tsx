// Thẻ công thức của ly đang chọn. Dễ: luôn hiện vài bước quanh bước kế (bước kế sáng lên).
// Vừa/Khó: chạm nút Thẻ ở Hud mới mở cả danh sách (bị trừ điểm), đóng bằng X.
// Dùng order.steps (đúng những bước lõi chấm) thay cho RecipeSteps (tính lại từ Công thức gốc).
import { memo } from "react";
import { ScrollView, View } from "react-native";
import { describeOptions, describeStep } from "../../recipes/resolve";
import type { ResolvedStep } from "../../recipes/types";
import { useTheme } from "../../theme/ThemeContext";
import { CloseButton } from "../../ui/CloseButton";
import { Glyph } from "../../ui/icons";
import { Text } from "../../ui/Text";
import { IngredientIcon } from "../art";
import type { GameState } from "../engine/types";

const SHORT_H = 120; // thẻ thấp hơn thì bỏ dòng vừa xong, nhường chỗ cho bước đang làm
const AROUND = 2; // Dễ: số bước hiện từ bước kế trở đi (kèm một bước vừa xong phía trên)

export const RecipeCard = memo(function RecipeCard({
  state,
  cupId,
  mode,
  maxHeight,
  onClose,
}: {
  state: GameState;
  cupId: string;
  mode: "always" | "peek";
  maxHeight: number;
  onClose?: () => void;
}) {
  const { palette } = useTheme();
  const cup = state.cups.find((k) => k.id === cupId);
  const order = cup && state.orders.find((o) => o.id === cup.orderId);
  const recipe = order && state.recipes?.find((r) => r.id === order.recipeId);
  if (!cup || !order || !recipe) return null;

  const matched = cup.matched ?? [];
  const next = order.steps.findIndex((_, i) => !matched.includes(i));
  const from =
    mode === "always"
      ? Math.max(
          0,
          (next < 0 ? order.steps.length : next) - (maxHeight < SHORT_H ? 0 : 1)
        )
      : 0;
  const to = mode === "always" ? from + AROUND + 1 : order.steps.length;
  const rows = order.steps.slice(from, to);

  return (
    <View
      style={{
        maxHeight,
        backgroundColor: palette.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: palette.line,
        paddingVertical: 6,
        paddingHorizontal: 10,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Text
            numberOfLines={1}
            style={{ fontSize: 15, fontWeight: "700", color: palette.ink }}
          >
            {recipe.name}
          </Text>
          {mode === "peek" && (
            <Text
              numberOfLines={2}
              style={{ fontSize: 12, color: palette.muted }}
            >
              {describeOptions(order.options, recipe)}
            </Text>
          )}
        </View>
        {mode === "always" && (
          <Text style={{ fontSize: 12, color: palette.muted }}>
            {next < 0
              ? "Xong, giao khách"
              : `Bước ${next + 1}/${order.steps.length}`}
          </Text>
        )}
        {onClose && <CloseButton onPress={onClose} />}
      </View>
      <ScrollView style={{ marginTop: 4 }} scrollEnabled={mode === "peek"}>
        {rows.map((st, j) => {
          const i = from + j;
          return (
            <StepRow
              key={i}
              n={i + 1}
              step={st}
              text={describeStep(st, order.options)}
              done={matched.includes(i)}
              current={mode === "always" && i === next}
            />
          );
        })}
      </ScrollView>
    </View>
  );
});

function StepRow({
  n,
  step,
  text,
  done,
  current,
}: {
  n: number;
  step: ResolvedStep;
  text: string;
  done: boolean;
  current: boolean;
}) {
  const { palette } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        minHeight: 30,
        paddingHorizontal: 6,
        borderRadius: 8,
        backgroundColor: current ? palette.accentSoft : undefined,
        opacity: done ? 0.55 : 1,
      }}
    >
      <View style={{ width: 22, alignItems: "center" }}>
        {done ? (
          <Glyph name="check" color={palette.green} size={18} />
        ) : (
          <Text
            style={{ fontSize: 13, fontWeight: "700", color: palette.muted }}
          >
            {n}
          </Text>
        )}
      </View>
      {step.item ? (
        <IngredientIcon id={step.item} size={26} />
      ) : (
        <View style={{ width: 26 }} />
      )}
      <Text
        style={{
          flex: 1,
          fontSize: 13,
          lineHeight: 18,
          color: current ? palette.accentDeep : palette.ink,
          fontWeight: current ? "700" : "400",
        }}
      >
        {text}
      </Text>
    </View>
  );
}
