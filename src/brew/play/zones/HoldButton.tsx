// Nút giữ để làm (khuấy, lắc, dầm): giữ đủ `holdMs` mới gửi, buông sớm thì thôi. Thanh dưới chữ cho thấy đã giữ bao lâu.
import { useEffect, useRef } from "react";
import { Animated, View } from "react-native";
import { Pressable } from "../../../ui/Pressable";
import { Text } from "../../../ui/Text";
import { zs } from "./styles";

export const HOLD_MS = 800;

export function HoldButton({
  label,
  a11y,
  onDone,
  holdMs = HOLD_MS,
}: {
  label: string;
  a11y: string;
  onDone: () => void;
  holdMs?: number;
}) {
  const p = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const start = () => {
    p.setValue(0);
    Animated.timing(p, {
      toValue: 1,
      duration: holdMs,
      useNativeDriver: false,
    }).start();
    timer.current = setTimeout(() => {
      timer.current = undefined;
      onDone();
    }, holdMs);
  };
  const stop = () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    p.stopAnimation();
    p.setValue(0);
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityHint="Giữ để làm"
      onPressIn={start}
      onPressOut={stop}
      style={zs.secondary}
    >
      <Text style={zs.secondaryText}>{label}</Text>
      <View style={[zs.track, { alignSelf: "stretch", marginTop: 3 }]}>
        <Animated.View
          style={[
            zs.fill,
            {
              width: p.interpolate({
                inputRange: [0, 1],
                outputRange: ["0%", "100%"],
              }),
            },
          ]}
        />
      </View>
    </Pressable>
  );
}
