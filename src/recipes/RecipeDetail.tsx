// Trang một món của Sổ công thức: chọn Size / Độ ngọt / Đá (+ topping gọi thêm), hiện các bước đúng lượng.
// Phần chọn ghim ở trên, mỗi mục một hàng; chỉ các bước cuộn, để đổi lựa chọn mà vẫn thấy bước (user 21/12).
import { useEffect, useState, type ReactNode } from "react";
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
import type { DrinkOptions, IceLevel, Recipe, ToppingDose } from "./types";

// Nhãn ngắn trên nút: tên hàng ("Đường", "Đá") đã nói phần còn lại.
const ICE_SHORT: Record<IceLevel, string> = {
  nhieu: "Nhiều",
  binhthuong: "Bình thường",
  it: "Ít",
  khong: "Không",
};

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
    <View style={styles.page}>
      <View style={styles.pinned}>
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
            fixed={recipe.sizes.length === 1 ? `Chỉ ${o.size}` : null}
            items={recipe.sizes.map((s) => ({ key: s, label: s }))}
            value={o.size}
            onPick={(size) => set({ size })}
          />
          <Choice
            label="Đường"
            fixed={fixedSugar ? "Cố định" : null}
            items={recipe.sugars.map((s) => ({ key: s, label: `${s}%` }))}
            value={o.sugar}
            onPick={(sugar) => set({ sugar })}
          />
          <Choice
            label="Đá"
            fixed={recipe.ices.length === 1 ? ICE_SHORT[o.ice] : null}
            items={recipe.ices.map((s) => ({ key: s, label: ICE_SHORT[s] }))}
            value={o.ice}
            onPick={(ice) => set({ ice })}
          />
          {recipe.addons && doses.length > 0 && (
            <Row label="Thêm">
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
                    accessibilityLabel={`Topping gọi thêm ${INGREDIENTS[d.item].name}`}
                    aria-checked={on}
                  >
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>
                      {on ? "✓ " : "+ "}
                      {INGREDIENTS[d.item].name}
                    </Text>
                  </Pressable>
                );
              })}
            </Row>
          )}
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollBody}
      >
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
    </View>
  );
}

// Một hàng chọn: tên bên trái, nút xếp ngang (nhiều nút thì vuốt ngang), cao cố định để phần ghim không phình.
function Row({
  label,
  children,
  group,
}: {
  label: string;
  children: ReactNode;
  group?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <ScrollView
        horizontal
        style={styles.rowScroll}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        role={group ? "radiogroup" : undefined}
        aria-label={label}
      >
        {children}
      </ScrollView>
    </View>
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
  if (fixed)
    return (
      <View style={styles.field}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.fixed}>{fixed}</Text>
      </View>
    );
  return (
    <Row label={label} group>
      {items.map((it) => (
        <Chip
          key={it.key}
          label={it.label}
          selected={it.key === value}
          onPress={() => onPick(it.key)}
        />
      ))}
    </Row>
  );
}

const styles = themedStyles((c: Palette) => ({
  page: { flex: 1, width: "100%", maxWidth: 640, alignSelf: "center" },
  pinned: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  scroll: { flex: 1 },
  scrollBody: {
    padding: 16,
    paddingTop: 10,
    paddingBottom: 120, // chừa chỗ thanh tab nổi
    gap: 12,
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
    padding: 12,
    gap: 8,
  },
  cardTitle: { fontSize: 18, fontWeight: "700", color: c.ink },
  field: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  label: { width: 52, fontSize: 13, fontWeight: "600", color: c.muted },
  fixed: { flex: 1, fontSize: 16, color: c.ink },
  rowScroll: { flex: 1 },
  chips: { flexDirection: "row", alignItems: "center", gap: 8 },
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
