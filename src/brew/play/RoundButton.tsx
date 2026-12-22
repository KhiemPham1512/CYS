// Nút tròn 2D: nền theo nhóm hành động.
import { StyleSheet, View } from "react-native";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import { ACTION, GAME, GAME_FONT, type ActionKind } from "./gameTheme";
import { GameIcon, type IconName } from "./icons";

export type RoundButtonProps = {
  kind: ActionKind;
  icon: IconName;
  label: string;
  a11y: string;
  onPress?: () => void;
  disabled?: boolean;
  size?: number;
  expanded?: boolean;
};

export function RoundButton({
  kind,
  icon,
  label,
  a11y,
  onPress,
  disabled = false,
  size = 56,
  expanded,
}: RoundButtonProps) {
  const iconColor = kind === "tool" ? GAME.ink : "#FFFFFF";
  const iconSize = Math.round(size * 0.5);
  const hitPad = size < 48 ? Math.ceil((48 - size) / 2) : 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{
        disabled,
        ...(expanded !== undefined ? { expanded } : {}),
      }}
      disabled={disabled}
      hitSlop={hitPad > 0 ? hitPad : undefined}
      onPress={onPress}
      style={[
        s.root,
        { minWidth: Math.max(size, 48), opacity: disabled ? 0.4 : 1 },
      ]}
    >
      <View
        style={[
          s.circle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: ACTION[kind],
          },
        ]}
      >
        <GameIcon name={icon} size={iconSize} color={iconColor} />
      </View>
      <Text maxFontSizeMultiplier={1.3} style={s.label}>
        {label}
      </Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  root: {
    alignItems: "center",
    minHeight: 48,
  },
  circle: {
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    marginTop: 4,
    fontFamily: GAME_FONT.semi,
    fontSize: 13,
    lineHeight: 16,
    color: GAME.ink,
    textAlign: "center",
  },
});
