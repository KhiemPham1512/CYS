// Thanh dưới cùng màn chơi: đồng hồ ca (còn lại), điểm (+/- vừa được hiện rồi mờ), nút thẻ công thức
// (Vừa/Khó: xem bị trừ điểm), tạm dừng.
import { memo, useEffect, useRef } from "react";
import { Animated, View } from "react-native";
import { useTheme } from "../../theme/ThemeContext";
import { Glyph } from "../../ui/icons";
import { useReduceMotion } from "../../ui/motion";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import type { Flash } from "./useGame";

export const HUD_H = 52;

const clock = (ms: number) => {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export const Hud = memo(function Hud({
  leftMs,
  score,
  flash,
  peekPenalty,
  canPeek,
  onPeek,
  onPause,
}: {
  leftMs: number;
  score: number;
  flash: Flash;
  peekPenalty?: number; // có = độ khó phải chạm để xem thẻ
  canPeek: boolean;
  onPeek: () => void;
  onPause: () => void;
}) {
  const { palette } = useTheme();
  const reduce = useReduceMotion();
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!flash.key || !flash.delta) return;
    fade.setValue(1);
    Animated.timing(fade, {
      toValue: 0,
      duration: reduce ? 900 : 1_200,
      delay: 300,
      useNativeDriver: true,
    }).start();
  }, [flash.key, flash.delta, fade, reduce]);

  const urgent = leftMs <= 30_000;
  const btn = {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    borderRadius: 8,
  };
  return (
    <View
      style={{
        height: HUD_H,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 12,
        backgroundColor: palette.surface,
        borderTopWidth: 1,
        borderColor: palette.line,
      }}
    >
      <Text
        accessibilityLabel={`Còn ${clock(leftMs)}`}
        style={{
          fontSize: 18,
          fontWeight: "700",
          color: urgent ? palette.red : palette.ink,
          minWidth: 52,
          fontVariant: ["tabular-nums"],
        }}
      >
        {clock(leftMs)}
      </Text>
      <View
        style={{
          flex: 1,
          flexDirection: "row",
          alignItems: "baseline",
          gap: 8,
        }}
      >
        <Text style={{ fontSize: 13, color: palette.muted }}>Điểm</Text>
        <Text
          style={{
            fontSize: 18,
            fontWeight: "700",
            color: palette.ink,
            fontVariant: ["tabular-nums"],
          }}
        >
          {score}
        </Text>
        <Animated.Text
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={{
            opacity: fade,
            fontSize: 15,
            fontWeight: "700",
            color: flash.delta < 0 ? palette.red : palette.green,
            transform: [
              {
                translateY: reduce
                  ? 0
                  : fade.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-8, 0],
                    }),
              },
            ],
          }}
        >
          {flash.delta > 0 ? `+${flash.delta}` : flash.delta}
        </Animated.Text>
      </View>
      {peekPenalty !== undefined && (
        <Pressable
          onPress={onPeek}
          disabled={!canPeek}
          accessibilityRole="button"
          accessibilityLabel={`Xem thẻ công thức, trừ ${peekPenalty} điểm`}
          style={[
            btn,
            {
              flexDirection: "row",
              gap: 4,
              paddingHorizontal: 10,
              borderWidth: 1.5,
              borderColor: palette.accentDeep,
              opacity: canPeek ? 1 : 0.4,
            },
          ]}
        >
          <Text
            style={{
              fontSize: 13,
              fontWeight: "600",
              color: palette.accentDeep,
            }}
          >
            Thẻ −{peekPenalty}
          </Text>
        </Pressable>
      )}
      <Pressable
        onPress={onPause}
        accessibilityRole="button"
        accessibilityLabel="Tạm dừng"
        style={[btn, { backgroundColor: palette.accentSoft }]}
      >
        <Glyph name="pause" color={palette.accentDeep} size={22} />
      </Pressable>
    </View>
  );
});
