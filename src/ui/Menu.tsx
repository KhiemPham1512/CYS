import { useRef, useState, type ComponentRef, type ReactNode } from "react";
import {
  Modal,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { themedStyles } from "../theme/themedStyles";
import { useTheme } from "../theme/ThemeContext";
import type { Palette } from "../theme/themes";
import { Glyph } from "./icons";
import { menuPosition, type Rect } from "./menuPosition";
import { Pressable } from "./Pressable";
import { Text } from "./Text";

export type MenuItem = {
  key: string;
  label: string;
  onPress: () => void;
  danger?: boolean;
  selected?: boolean;
  disabled?: boolean;
  divider?: boolean;
};

type PressState = { pressed: boolean; hovered?: boolean };

// Menu thả xuống dùng chung cho bảng, bộ chọn và thanh bên web admin.
export function Menu({
  items,
  label,
  trigger,
  triggerStyle,
  width = 220,
  disabled,
}: {
  items: MenuItem[];
  label: string;
  trigger?: ReactNode;
  triggerStyle?: StyleProp<ViewStyle>;
  width?: number;
  disabled?: boolean;
}) {
  const { palette } = useTheme();
  const viewport = useWindowDimensions();
  const anchorRef = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<Rect | null>(null);
  const [menuSize, setMenuSize] = useState<{
    width: number;
    height: number;
  } | null>(null);

  const open = anchor !== null;

  const close = () => {
    setAnchor(null);
    setMenuSize(null);
  };

  const openMenu = () => {
    if (disabled) return;
    anchorRef.current?.measureInWindow((x, y, w, h) => {
      setMenuSize(null);
      setAnchor({ x, y, width: w, height: h });
    });
  };

  const onMenuLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    setMenuSize((prev) =>
      prev && prev.width === w && prev.height === h
        ? prev
        : { width: w, height: h }
    );
  };

  const dividerCount = items.filter((item) => item.divider).length;
  // Ước lượng chiều cao trước khi onLayout đo xong để tránh giật vị trí lúc mở.
  const estHeight = items.length * 44 + dividerCount * 9 + 8;
  const pos = anchor
    ? menuPosition(anchor, menuSize ?? { width, height: estHeight }, viewport)
    : null;

  return (
    <>
      {/* collapsable={false} giữ View thật cho measureInWindow trên điện thoại; web không nhận thuộc tính này. */}
      <View
        ref={anchorRef}
        collapsable={Platform.OS === "web" ? undefined : false}
      >
        <Pressable
          onPress={openMenu}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ expanded: open, disabled: Boolean(disabled) }}
          style={(state) => {
            const { pressed, hovered } = state as PressState;
            return [
              trigger ? styles.customTrigger : styles.iconTrigger,
              triggerStyle,
              (pressed || hovered) && !disabled && styles.hover,
              disabled && styles.disabled,
            ];
          }}
        >
          {trigger ?? <Glyph name="more" color={palette.muted} size={20} />}
        </Pressable>
      </View>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={close}
      >
        <View style={styles.overlay}>
          <Pressable
            onPress={close}
            accessibilityLabel="Đóng menu"
            style={() => StyleSheet.absoluteFill}
          />
          {pos ? (
            <View
              onLayout={onMenuLayout}
              accessibilityRole="menu"
              style={[styles.card, { width, top: pos.top, left: pos.left }]}
            >
              {items.map((item) => (
                <View key={item.key}>
                  {item.divider ? <View style={styles.divider} /> : null}
                  <Pressable
                    onPress={() => {
                      if (item.disabled) return;
                      close();
                      item.onPress();
                    }}
                    disabled={item.disabled}
                    accessibilityRole="menuitem"
                    accessibilityState={{
                      selected: item.selected,
                      disabled: Boolean(item.disabled),
                    }}
                    style={(state) => {
                      const { pressed, hovered } = state as PressState;
                      return [
                        styles.item,
                        (pressed || hovered) && !item.disabled && styles.hover,
                        item.disabled && styles.disabled,
                      ];
                    }}
                  >
                    <Text
                      style={[
                        styles.itemLabel,
                        item.danger && styles.dangerLabel,
                        item.selected && styles.selectedLabel,
                      ]}
                    >
                      {item.label}
                    </Text>
                    {item.selected ? (
                      <Glyph
                        name="check"
                        color={palette.accentDeep}
                        size={18}
                      />
                    ) : null}
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </Modal>
    </>
  );
}

const styles = themedStyles((c: Palette) => ({
  iconTrigger: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
  },
  customTrigger: {
    minHeight: 44,
    justifyContent: "center",
    borderRadius: 8,
  },
  hover: { backgroundColor: c.accentSoft },
  disabled: { opacity: 0.5 },
  overlay: { flex: 1 },
  card: {
    position: "absolute",
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    paddingVertical: 4,
  },
  divider: {
    height: 1,
    backgroundColor: c.line,
    marginVertical: 4,
  },
  item: {
    minHeight: 44,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  itemLabel: {
    flexShrink: 1,
    fontSize: 15,
    color: c.ink,
  },
  dangerLabel: { color: c.red },
  selectedLabel: { fontWeight: "600" },
}));
