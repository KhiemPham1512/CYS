import { useEffect } from "react";
import { View } from "react-native";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { CloseButton } from "./CloseButton";
import { Text } from "./Text";

const SHOW_MS = 5000;

// Ô thông báo ngắn: tự ẩn sau 5 s hoặc bấm X. Đổi `lines` (mảng mới) thì đếm lại từ đầu.
export function Toast({
  lines,
  onClose,
}: {
  lines: string[];
  onClose: () => void;
}) {
  useEffect(() => {
    const t = setTimeout(onClose, SHOW_MS);
    return () => clearTimeout(t);
  }, [lines, onClose]);
  return (
    <View style={styles.box} accessibilityLiveRegion="polite">
      <View style={styles.text}>
        {lines.map((line, i) => (
          <Text key={i} style={styles.line}>
            {line}
          </Text>
        ))}
      </View>
      <CloseButton onPress={onClose} />
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    paddingLeft: 14,
    paddingVertical: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.accentSoft,
  },
  text: { flex: 1, gap: 2, paddingVertical: 6 },
  line: { fontSize: 15, color: c.ink, fontVariant: ["tabular-nums"] },
}));
