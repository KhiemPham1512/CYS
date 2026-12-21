// Màn chọn độ khó (nhớ lần trước) + kỷ lục từng độ khó + Chơi / Hướng dẫn / Cài đặt / Công thức.
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { themedStyles } from "../../theme/themedStyles";
import type { Palette } from "../../theme/themes";
import { Loading } from "../../ui/Loading";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import { DIFFICULTY } from "../engine/config";
import type { Difficulty, InputMode } from "../engine/types";
import type { Best } from "../storage";
import { ShellButton, shellStyles } from "./ui";

export const LEVEL_NAME: Record<Difficulty, string> = {
  de: "Dễ",
  vua: "Vừa",
  kho: "Khó",
};
const INPUT: Record<InputMode, string> = {
  buttons: "chọn lượng bằng nút",
  guided: "chạm từng vá, có vạch đích",
  free: "giữ để rót, tự canh vạch",
};

export type DataState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; recipeCount: number };

export function Menu({
  difficulty,
  best,
  data,
  onPick,
  onPlay,
  onRetry,
  onHelp,
  onSettings,
  onOpenRecipes,
}: {
  difficulty: Difficulty;
  best: Best;
  data: DataState;
  onPick: (d: Difficulty) => void;
  onPlay: () => void;
  onRetry: () => void;
  onHelp: () => void;
  onSettings: () => void;
  onOpenRecipes?: () => void;
}) {
  const { top, bottom } = useSafeAreaInsets();
  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.body,
        { paddingTop: top + 20, paddingBottom: bottom + 24 },
      ]}
    >
      <View style={styles.label}>
        <Text style={styles.title} accessibilityRole="header">
          Pha Lẹ Kẻo Trễ
        </Text>
      </View>

      <View
        style={shellStyles.card}
        accessibilityRole="radiogroup"
        aria-label="Độ khó"
      >
        <Text style={shellStyles.cardTitle}>Độ khó</Text>
        {(["de", "vua", "kho"] as const).map((d) => {
          const c = DIFFICULTY[d];
          const on = d === difficulty;
          const record = best[d];
          return (
            <Pressable
              key={d}
              onPress={() => onPick(d)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[styles.level, on && styles.levelOn]}
            >
              <View style={styles.levelText}>
                <Text style={[styles.levelName, on && styles.levelNameOn]}>
                  {LEVEL_NAME[d]}
                </Text>
                <Text style={shellStyles.muted}>
                  {c.shiftMs / 60_000} phút, {INPUT[c.inputMode]}
                </Text>
              </View>
              <View style={styles.record}>
                <Text style={styles.recordLabel}>Kỷ lục</Text>
                <Text style={styles.recordValue}>
                  {record === undefined ? "Chưa có" : record}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {data.status === "loading" ? (
        <Loading />
      ) : data.status === "error" ? (
        <View style={shellStyles.card}>
          <Text style={shellStyles.error}>{data.message}</Text>
          <ShellButton label="Thử lại" kind="secondary" onPress={onRetry} />
        </View>
      ) : data.recipeCount === 0 ? (
        <View style={shellStyles.card}>
          <Text style={shellStyles.cardTitle}>Chưa có món để pha</Text>
          <Text style={shellStyles.muted}>
            Sổ công thức chưa có món nào. Khi Quản trị cấp cao thêm Công thức,
            game sẽ có đơn để chơi.
          </Text>
          <ShellButton label="Tải lại" kind="secondary" onPress={onRetry} />
        </View>
      ) : (
        <ShellButton
          label={`Chơi ${LEVEL_NAME[difficulty]}`}
          onPress={onPlay}
          big
        />
      )}

      <View style={styles.more}>
        <View style={styles.moreItem}>
          <ShellButton label="Hướng dẫn" kind="secondary" onPress={onHelp} />
        </View>
        <View style={styles.moreItem}>
          <ShellButton label="Cài đặt" kind="secondary" onPress={onSettings} />
        </View>
        {onOpenRecipes && (
          <View style={styles.moreItem}>
            <ShellButton
              label="Công thức"
              kind="secondary"
              onPress={onOpenRecipes}
            />
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = themedStyles((c: Palette) => ({
  root: { flex: 1, backgroundColor: c.bg },
  body: {
    paddingHorizontal: 16,
    gap: 16,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
  },
  // Tên game nhỏ lại thành tem dán, cùng dáng tem ở màn chờ.
  label: {
    alignSelf: "center",
    backgroundColor: c.surface,
    borderColor: c.accent,
    borderWidth: 2,
    borderStyle: "dashed",
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 18,
    transform: [{ rotate: "-2deg" }],
  },
  title: { fontSize: 24, fontWeight: "700", color: c.accentDeep },
  level: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: c.line,
  },
  levelOn: { backgroundColor: c.accentSoft, borderColor: c.accentDeep },
  levelText: { flex: 1, gap: 2 },
  levelName: { fontSize: 18, fontWeight: "600", color: c.ink },
  levelNameOn: { fontWeight: "700", color: c.accentDeep },
  record: { alignItems: "flex-end" },
  recordLabel: { fontSize: 12, color: c.muted },
  recordValue: { fontSize: 16, fontWeight: "700", color: c.ink },
  more: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  moreItem: { flexGrow: 1, flexBasis: 120 },
}));
