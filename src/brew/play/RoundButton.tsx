// Nút tròn 2D: nền theo nhóm hành động, hỗ trợ giữ HOLD_MS kèm vòng tiến độ dùng native driver.
import { useCallback, useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import { ACTION, GAME, GAME_FONT, type ActionKind } from "./gameTheme";
import { GameIcon, type IconName } from "./icons";
import { HOLD_MS } from "./zones/HoldButton";

export type RoundButtonProps = {
  kind: ActionKind;
  icon: IconName;
  label: string;
  a11y: string;
  onPress?: () => void;
  onHoldDone?: () => void;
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
  onHoldDone,
  disabled = false,
  size = 56,
  expanded,
}: RoundButtonProps) {
  const isHold = onHoldDone !== undefined;
  const p = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const stopHold = useCallback(() => {
    if (timer.current !== undefined) {
      clearTimeout(timer.current);
      timer.current = undefined;
    }
    p.stopAnimation();
    p.setValue(0);
  }, [p]);

  useEffect(() => {
    if (disabled) stopHold();
  }, [disabled, stopHold]);

  useEffect(() => stopHold, [stopHold]);

  const startHold = () => {
    if (disabled || !onHoldDone) return;
    stopHold();
    Animated.timing(p, {
      toValue: 1,
      duration: HOLD_MS,
      useNativeDriver: true,
    }).start();
    timer.current = setTimeout(() => {
      timer.current = undefined;
      p.setValue(0);
      onHoldDone();
    }, HOLD_MS);
  };

  const handlePress = () => {
    if (disabled || isHold) return;
    onPress?.();
  };

  const iconColor = kind === "tool" ? GAME.ink : "#FFFFFF";
  const iconSize = Math.round(size * 0.5);
  const hitPad = size < 48 ? Math.ceil((48 - size) / 2) : 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityHint={isHold ? "Giữ để làm" : undefined}
      accessibilityState={{
        disabled,
        ...(expanded !== undefined ? { expanded } : {}),
      }}
      disabled={disabled}
      hitSlop={hitPad > 0 ? hitPad : undefined}
      onPress={isHold ? undefined : handlePress}
      onPressIn={isHold ? startHold : undefined}
      onPressOut={isHold ? stopHold : undefined}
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
        {isHold ? (
          <HoldRing progress={p} size={size} color={iconColor} />
        ) : null}
        <GameIcon name={icon} size={iconSize} color={iconColor} />
      </View>
      <Text maxFontSizeMultiplier={1.3} style={s.label}>
        {label}
      </Text>
    </Pressable>
  );
}

// Vòng tiến độ xoay theo 2 nửa hình tròn để chạy mượt với useNativeDriver: true.
function HoldRing({
  progress,
  size,
  color,
}: {
  progress: Animated.Value;
  size: number;
  color: string;
}) {
  // Đảm bảo kích thước chẵn để nửa trái/phải khít không hở đường ghép.
  const ring = size - (size % 2 === 0 ? 4 : 5);
  const half = ring / 2;
  const radius = ring / 2;

  const opacity = progress.interpolate({
    inputRange: [0, 0.01, 1],
    outputRange: [0, 1, 1],
  });
  const rightRotate = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ["-135deg", "45deg", "45deg"],
  });
  const leftRotate = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ["-135deg", "-135deg", "45deg"],
  });

  const arcBase = {
    position: "absolute" as const,
    top: 0,
    width: ring,
    height: ring,
    borderRadius: radius,
    borderWidth: 3,
    borderColor: "transparent",
  };

  return (
    <Animated.View
      pointerEvents="none"
      style={[s.ringWrap, { width: ring, height: ring, opacity }]}
    >
      <View style={[s.halfBox, { right: 0, width: half, height: ring }]}>
        <Animated.View
          style={[
            arcBase,
            {
              left: -half,
              borderTopColor: color,
              borderRightColor: color,
              transform: [{ rotate: rightRotate }],
            },
          ]}
        />
      </View>
      <View style={[s.halfBox, { left: 0, width: half, height: ring }]}>
        <Animated.View
          style={[
            arcBase,
            {
              left: 0,
              borderBottomColor: color,
              borderLeftColor: color,
              transform: [{ rotate: leftRotate }],
            },
          ]}
        />
      </View>
    </Animated.View>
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
  ringWrap: {
    position: "absolute",
  },
  halfBox: {
    position: "absolute",
    top: 0,
    overflow: "hidden",
  },
});
