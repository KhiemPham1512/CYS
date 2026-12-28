import { View } from "react-native";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Pressable } from "./Pressable";
import { Text } from "./Text";

export function Choices<T extends string | number | boolean>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
}) {
  return (
    <View
      style={styles.choices}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={String(o.key)}
            style={[styles.choice, on && styles.choiceOn]}
            onPress={() => onChange(o.key)}
            accessibilityRole="radio"
            aria-checked={on}
          >
            <Text style={[styles.choiceText, on && styles.choiceTextOn]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    backgroundColor: c.surface,
  },
  choiceOn: { backgroundColor: c.accentDeep, borderColor: c.accentDeep },
  choiceText: { fontSize: 14, fontWeight: "600", color: c.ink },
  choiceTextOn: { color: c.onAccent },
}));
