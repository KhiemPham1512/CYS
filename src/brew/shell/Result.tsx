// Bảng kết quả một ca: điểm, số ly đúng, lỗi, 1–3 sao, kỷ lục mới → Chơi lại / Về màn chờ.
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { themedStyles } from "../../theme/themedStyles";
import type { Palette } from "../../theme/themes";
import { useTheme } from "../../theme/ThemeContext";
import { Text } from "../../ui/Text";
import type { ShiftResult } from "../engine/types";
import { LEVEL_NAME } from "./Menu";
import { ShellButton, Star, shellStyles } from "./ui";

export function Result({
  result,
  isRecord,
  onAgain,
  onHome,
}: {
  result: ShiftResult;
  isRecord: boolean;
  onAgain: () => void;
  onHome: () => void;
}) {
  const { top, bottom } = useSafeAreaInsets();
  const { palette } = useTheme();
  return (
    <View
      style={[
        styles.root,
        { paddingTop: top + 24, paddingBottom: bottom + 24 },
      ]}
    >
      <View style={styles.inner}>
        <View style={[shellStyles.card, styles.card]}>
          <Text style={shellStyles.muted}>
            Hết ca, độ khó {LEVEL_NAME[result.difficulty]}
          </Text>
          <View
            style={styles.stars}
            accessible
            accessibilityLabel={`${result.stars} trên 3 sao`}
          >
            {[1, 2, 3].map((n) => (
              <Star
                key={n}
                on={n <= result.stars}
                size={48}
                color={palette.accent}
                off={palette.muted}
              />
            ))}
          </View>
          <Text style={styles.score}>{result.score}</Text>
          <Text style={shellStyles.muted}>điểm</Text>
          {isRecord && <Text style={styles.record}>Kỷ lục mới</Text>}
          <View style={styles.stats}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{result.served}</Text>
              <Text style={shellStyles.muted}>ly giao đúng</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{result.mistakes}</Text>
              <Text style={shellStyles.muted}>lỗi</Text>
            </View>
          </View>
        </View>
        <View style={styles.actions}>
          <ShellButton label="Chơi lại" onPress={onAgain} big />
          <ShellButton label="Về màn chờ" kind="secondary" onPress={onHome} />
        </View>
      </View>
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  root: {
    flex: 1,
    backgroundColor: c.bg,
    paddingHorizontal: 16,
    justifyContent: "center",
  },
  inner: {
    gap: 20,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
  },
  card: { alignItems: "center", paddingVertical: 24 },
  stars: { flexDirection: "row", gap: 8 },
  score: { fontSize: 56, lineHeight: 68, fontWeight: "700", color: c.ink },
  record: {
    fontSize: 15,
    fontWeight: "700",
    color: c.accentDeep,
    backgroundColor: c.accentSoft,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: "hidden",
  },
  stats: { flexDirection: "row", gap: 32, marginTop: 4 },
  stat: { alignItems: "center" },
  statValue: { fontSize: 24, fontWeight: "700", color: c.ink },
  actions: { gap: 10 },
}));
