import type { ReactNode } from "react";
import { View } from "react-native";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { useCountUp } from "../ui/entrance";
import { Pressable } from "../ui/Pressable";
import { Text } from "../ui/Text";

const whole = (n: number) =>
  n.toLocaleString("vi-VN", { maximumFractionDigits: 0 });

export function Figures({
  label,
  value,
  unit,
  note,
  missing,
  children,
}: {
  label: string;
  value: number | null;
  unit: string;
  note: string;
  missing?: string;
  children: ReactNode;
}) {
  const shown = useCountUp(value ?? 0);
  return (
    <View style={styles.strip}>
      <View style={styles.hero}>
        <Text style={styles.label}>{label}</Text>
        {value === null ? (
          <Text style={styles.missing}>{missing}</Text>
        ) : (
          <Text
            style={styles.value}
            accessibilityLabel={`${whole(value)} ${unit}`}
          >
            {whole(shown)} <Text style={styles.unit}>{unit}</Text>
          </Text>
        )}
        <Text style={styles.note}>{note}</Text>
      </View>
      <View style={styles.side}>{children}</View>
    </View>
  );
}

export function SideFigure({
  value,
  label,
  on,
  onPress,
}: {
  value: number;
  label: string;
  on?: boolean;
  onPress?: () => void;
}) {
  const shown = useCountUp(value);
  const body = (
    <>
      <Text style={[styles.sideValue, value === 0 && styles.zero]}>
        {whole(shown)}
      </Text>
      <Text style={styles.label}>{label}</Text>
    </>
  );
  if (!onPress || value === 0)
    return <View style={styles.sideItem}>{body}</View>;
  return (
    <Pressable
      style={(state) => {
        const { pressed, hovered } = state as {
          pressed: boolean;
          hovered?: boolean;
        };
        return [
          styles.sideItem,
          styles.button,
          (hovered || pressed) && styles.hover,
          on && styles.on,
        ];
      }}
      accessibilityRole="button"
      aria-pressed={!!on}
      accessibilityLabel={`${value} ${label}, xem danh sách`}
      onPress={onPress}
    >
      {body}
    </Pressable>
  );
}

const styles = themedStyles((c: Palette) => ({
  strip: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-end",
    gap: 12,
    columnGap: 48,
  },
  hero: { flexShrink: 1, flexBasis: 352 },
  label: { fontSize: 13, color: c.muted },
  value: { fontSize: 44, lineHeight: 54, fontWeight: "700", color: c.ink },
  unit: { fontSize: 20, fontWeight: "600", color: c.muted },
  missing: { fontSize: 20, lineHeight: 54, fontWeight: "600", color: c.muted },
  note: { fontSize: 14, color: c.ink },
  side: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  sideItem: { minWidth: 120, paddingVertical: 10 },
  button: {
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    backgroundColor: c.surface,
  },
  hover: { borderColor: c.accent },
  on: { borderColor: c.accentDeep, backgroundColor: c.accentSoft },
  sideValue: { fontSize: 22, fontWeight: "700", color: c.ink },
  zero: { color: c.muted },
}));
