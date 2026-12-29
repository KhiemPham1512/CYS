import { View } from "react-native";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { Pressable } from "../ui/Pressable";
import { Text } from "../ui/Text";

export function LoadError({
  text,
  onRetry,
}: {
  text: string;
  onRetry: () => void;
}) {
  return (
    <View style={styles.row} accessibilityRole="alert">
      <Text style={styles.text}>{text}</Text>
      <Pressable
        style={styles.retry}
        accessibilityRole="button"
        onPress={onRetry}
      >
        <Text style={styles.retryText}>Thử lại</Text>
      </Pressable>
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 12,
  },
  text: { fontSize: 15, fontWeight: "600", color: c.red },
  retry: {
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: c.accentDeep,
    borderRadius: 8,
    backgroundColor: c.surface,
  },
  retryText: { fontSize: 15, fontWeight: "600", color: c.accentDeep },
}));
