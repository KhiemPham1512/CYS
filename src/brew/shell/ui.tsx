// Nút và khung dùng chung của các màn vỏ game (theo DESIGN.md: nút chính nền accentDeep, nút phụ viền).
import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { themedStyles } from "../../theme/themedStyles";
import type { Palette } from "../../theme/themes";
import { useTheme } from "../../theme/ThemeContext";
import { Glyph } from "../../ui/icons";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";

export function ShellButton({
  label,
  onPress,
  kind = "primary",
  disabled,
  big,
}: {
  label: string;
  onPress: () => void;
  kind?: "primary" | "secondary";
  disabled?: boolean;
  big?: boolean;
}) {
  const primary = kind === "primary";
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={[
        styles.btn,
        primary ? styles.primary : styles.secondary,
        big && styles.big,
        disabled && styles.disabled,
      ]}
    >
      <Text
        style={[
          styles.btnText,
          primary ? styles.primaryText : styles.secondaryText,
          big && styles.bigText,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** Màn con của vỏ game: tiêu đề + nút X về màn chờ, nội dung cuộn được. */
export function ShellPage({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { top, bottom } = useSafeAreaInsets();
  const { palette } = useTheme();
  return (
    <View style={[styles.page, { paddingTop: top }]}>
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Về màn chờ"
          hitSlop={6}
          style={styles.close}
        >
          <Glyph name="close" color={palette.accentDeep} size={24} />
        </Pressable>
      </View>
      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: 24 + bottom }]}
      >
        {children}
      </ScrollView>
    </View>
  );
}

/** Ngôi sao xếp hạng ca (1–3 sao). */
export function Star({
  on,
  size,
  color,
  off,
}: {
  on: boolean;
  size: number;
  color: string;
  off: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.5l1.3-6.6L2.5 9.3l6.6-.8z"
        fill={on ? color : "none"}
        stroke={on ? color : off}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export const shellStyles = themedStyles((c: Palette) => ({
  card: {
    backgroundColor: c.surface,
    borderColor: c.line,
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  cardTitle: { fontSize: 18, fontWeight: "700", color: c.ink },
  muted: { fontSize: 14, color: c.muted },
  error: { fontSize: 15, color: c.red },
}));

const styles = themedStyles((c: Palette) => ({
  btn: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  big: { minHeight: 56 },
  primary: { backgroundColor: c.accentDeep },
  secondary: {
    borderWidth: 1.5,
    borderColor: c.accentDeep,
    backgroundColor: c.surface,
  },
  disabled: { opacity: 0.45 },
  btnText: { fontSize: 16, fontWeight: "600" },
  bigText: { fontSize: 18, fontWeight: "700" },
  primaryText: { color: c.onAccent },
  secondaryText: { color: c.accentDeep },
  page: { flex: 1, backgroundColor: c.bg },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: 20,
    paddingRight: 8,
    minHeight: 56,
  },
  title: { fontSize: 24, fontWeight: "700", color: c.ink },
  close: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
  },
  body: {
    paddingHorizontal: 16,
    gap: 16,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
  },
}));
