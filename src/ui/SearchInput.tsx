import { forwardRef, type ComponentRef } from "react";
import {
  StyleSheet,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { useTheme } from "../theme/ThemeContext";
import { Glyph } from "./icons";
import { Pressable } from "./Pressable";
import { TextInput } from "./TextInput";

type Props = Omit<TextInputProps, "value" | "onChangeText"> & {
  value: string;
  onChangeText: (text: string) => void;
  containerStyle?: StyleProp<ViewStyle>;
};

// Ô tìm kiếm có nút X xóa nhanh chữ đang gõ ở góc phải.
export const SearchInput = forwardRef<ComponentRef<typeof TextInput>, Props>(
  function SearchInput(
    { containerStyle, style, value, onChangeText, ...rest },
    ref
  ) {
    const { palette } = useTheme();
    return (
      <View style={[styles.container, containerStyle]}>
        <TextInput
          ref={ref}
          {...rest}
          value={value}
          onChangeText={onChangeText}
          style={[style, styles.input]}
        />
        {value !== "" && (
          <Pressable
            style={styles.clear}
            onPress={() => onChangeText("")}
            accessibilityRole="button"
            accessibilityLabel="Xóa tìm kiếm"
            hitSlop={6}
          >
            <Glyph name="close" size={18} color={palette.muted} />
          </Pressable>
        )}
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: { justifyContent: "center" },
  input: { paddingRight: 44 },
  clear: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    width: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});
