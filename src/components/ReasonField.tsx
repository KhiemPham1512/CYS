import { View } from "react-native";
import { OWED_REASONS } from "../orders/receiving";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Pressable } from "../ui/Pressable";
import { Text } from "../ui/Text";
import { TextInput } from "../ui/TextInput";

export function ReasonField({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <View style={styles.box}>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {OWED_REASONS.map((reason) => {
          const selected = value === reason;
          return (
            <Pressable
              key={reason}
              style={[styles.chip, selected && styles.chipOn]}
              onPress={() => onChange(reason)}
              accessibilityRole="radio"
              aria-checked={selected}
            >
              <Text style={[styles.chipText, selected && styles.chipTextOn]}>
                {reason}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <TextInput
        style={styles.input}
        multiline
        maxLength={200}
        placeholder="Hoặc gõ lý do khác"
        accessibilityLabel="Lý do"
        value={value}
        onChangeText={onChange}
      />
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  box: { gap: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  chipOn: { backgroundColor: c.accentDeep, borderColor: c.accentDeep },
  chipText: { fontSize: 14, color: c.ink },
  chipTextOn: { color: c.onAccent },
  input: {
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    padding: 10,
    fontSize: 16,
    backgroundColor: c.surface,
  },
}));
