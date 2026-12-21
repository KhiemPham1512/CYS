// Trang một món của Sổ công thức: chọn Size / Độ ngọt / Đá (+ topping gọi thêm), hiện các bước đúng lượng.
import { useEffect, useState } from "react";
import { BackHandler, ScrollView, View } from "react-native";
import { Chip } from "../catalog/ItemPlacement";
import { themedStyles } from "../theme/themedStyles";
import { useTheme } from "../theme/ThemeContext";
import type { Palette } from "../theme/themes";
import { Glyph } from "../ui/icons";
import { Pressable } from "../ui/Pressable";
import { Text } from "../ui/Text";
import { defaultOptions, toggleAddon } from "./book";
import { INGREDIENTS } from "./ingredients";
import { RecipeSteps } from "./RecipeSteps";
import { ICE_LABELS, sugarLabel } from "./resolve";
import type { DrinkOptions, Recipe, ToppingDose } from "./types";

export function RecipeDetail({
  recipe,
  doses,
  onBack,
}: {
  recipe: Recipe;
  doses: ToppingDose[];
  onBack: () => void;
}) {
  const { palette } = useTheme();
  const [o, setO] = useState<DrinkOptions>(() => defaultOptions(recipe));
  const set = (patch: Partial<DrinkOptions>) =>
    setO((v) => ({ ...v, ...patch }));

  // Nút quay lại Android: về danh sách trước (đăng ký sau Home nên được hỏi trước).
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);

  const fixedSugar = recipe.sugars.length === 1;
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.head}>
        <Pressable
          style={styles.back}
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Về danh sách món"
          hitSlop={6}
        >
          <View style={styles.backIcon}>
            <Glyph name="chev" color={palette.accentDeep} size={24} />
          </View>
        </Pressable>
        <View style={styles.headText}>
          <Text style={styles.title} accessibilityRole="header">
            {recipe.name}
          </Text>
          <Text style={styles.sub}>{recipe.group}</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Choice
          label="Size"
          fixed={recipe.sizes.length === 1 ? `Chỉ size ${o.size}` : null}
          items={recipe.sizes.map((s) => ({ key: s, label: s }))}
          value={o.size}
          onPick={(size) => set({ size })}
        />
        <Choice
          label="Độ ngọt"
          fixed={fixedSugar ? "Độ ngọt cố định" : null}
          items={recipe.sugars.map((s) => ({ key: s, label: sugarLabel(s) }))}
          value={o.sugar}
          onPick={(sugar) => set({ sugar })}
        />
        <Choice
          label="Đá"
          fixed={recipe.ices.length === 1 ? ICE_LABELS[o.ice] : null}
          items={recipe.ices.map((s) => ({ key: s, label: ICE_LABELS[s] }))}
          value={o.ice}
          onPick={(ice) => set({ ice })}
        />
        {recipe.addons && doses.length > 0 && (
          <View style={styles.field}>
            <Text style={styles.label}>Topping gọi thêm</Text>
            <View style={styles.chips}>
              {doses.map((d) => {
                const on = o.addons.includes(d.item);
                return (
                  <Pressable
                    key={d.item}
                    style={[styles.chip, on && styles.chipOn]}
                    onPress={() =>
                      set({ addons: toggleAddon(o.addons, d.item) })
                    }
                    accessibilityRole="checkbox"
                    aria-checked={on}
                  >
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>
                      {on ? "✓ " : "+ "}
                      {INGREDIENTS[d.item].name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Các bước</Text>
        <RecipeSteps recipe={recipe} options={o} doses={doses} />
      </View>

      {recipe.notes.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Ghi chú</Text>
          {recipe.notes.map((n, i) => (
            <Text key={i} style={styles.noteLine}>
              • {n}
            </Text>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function Choice<K extends string | number>({
  label,
  fixed,
  items,
  value,
  onPick,
}: {
  label: string;
  fixed: string | null; // chỉ một lựa chọn: ghi chữ, không hiện nút chọn
  items: { key: K; label: string }[];
  value: K;
  onPick: (k: K) => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {fixed ? (
        <Text style={styles.fixed}>{fixed}</Text>
      ) : (
        <View style={styles.chips} role="radiogroup" aria-label={label}>
          {items.map((it) => (
            <Chip
              key={it.key}
              label={it.label}
              selected={it.key === value}
              onPress={() => onPick(it.key)}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  page: {
    padding: 16,
    paddingBottom: 120, // chừa chỗ thanh tab nổi
    gap: 12,
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
  },
  head: { flexDirection: "row", alignItems: "center", gap: 4 },
  back: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: -10,
  },
  backIcon: { transform: [{ rotate: "180deg" }] },
  headText: { flex: 1 },
  title: { fontSize: 22, fontWeight: "700", color: c.ink },
  sub: { fontSize: 13, color: c.muted },
  card: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  cardTitle: { fontSize: 18, fontWeight: "700", color: c.ink },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: "600", color: c.muted },
  fixed: { fontSize: 16, color: c.ink },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    justifyContent: "center",
    backgroundColor: c.surface,
  },
  chipOn: { backgroundColor: c.accentSoft, borderColor: c.accentDeep },
  chipText: { fontSize: 14, fontWeight: "600", color: c.ink },
  chipTextOn: { color: c.accentDeep },
  noteLine: { fontSize: 15, color: c.ink, lineHeight: 22 },
}));
