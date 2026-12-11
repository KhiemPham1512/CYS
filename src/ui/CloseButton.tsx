import { Pressable } from "./Pressable";
import { themedStyles } from "../theme/themedStyles";
import { useTheme } from "../theme/ThemeContext";
import type { Palette } from "../theme/themes";
import { Glyph } from "./icons";

// Nút X đóng khung/hộp, thay cho chữ "Đóng". Vùng bấm 44px theo DESIGN.md.
export function CloseButton({
  onPress,
  color,
}: {
  onPress: () => void;
  color?: string; // trên nền tối (bảng Hướng dẫn) cần màu sáng
}) {
  const { palette } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Đóng"
      hitSlop={6}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Glyph name="close" color={color ?? palette.accentDeep} size={24} />
    </Pressable>
  );
}

const styles = themedStyles((c: Palette) => ({
  button: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
  },
  pressed: { backgroundColor: c.accentSoft },
}));
