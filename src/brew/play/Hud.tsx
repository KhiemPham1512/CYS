// Thanh dưới cùng màn chơi: đồng hồ ca (còn lại), điểm (+/- vừa được hiện rồi mờ), nút thẻ công thức
// (Vừa/Khó: xem bị trừ điểm), tạm dừng; chừa chỗ bên phải cho nút Dụng cụ của ToolsRing.
import { memo, useEffect, useRef } from "react";
import { Animated, View } from "react-native";
import { useReduceMotion } from "../../ui/motion";
import { Text } from "../../ui/Text";
import { ACTION, GAME, GAME_FONT } from "./gameTheme";
import { RoundButton } from "./RoundButton";
import type { Flash } from "./useGame";

export const HUD_H = 88;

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

  return (
    <View
      style={{
        height: HUD_H,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingLeft: 12,
        // Chừa chỗ cho nút Dụng cụ cố định góc dưới phải ở ToolsRing.
        paddingRight: 76,
        backgroundColor: GAME.surface,
        borderTopWidth: 1,
        borderColor: GAME.line,
      }}
    >
      <Text
        accessibilityLabel={`Còn ${clock(leftMs)}`}
        style={{
          fontFamily: GAME_FONT.bold,
          fontSize: 20,
          color: urgent ? ACTION.discard : GAME.ink,
          minWidth: 54,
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
          gap: 6,
        }}
      >
        <Text style={{ fontSize: 13, color: GAME.muted }}>Điểm</Text>
        <Text
          style={{
            fontFamily: GAME_FONT.bold,
            fontSize: 20,
            color: GAME.ink,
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
            fontFamily: GAME_FONT.bold,
            fontSize: 15,
            color: flash.delta < 0 ? ACTION.discard : ACTION.take,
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
        <RoundButton
          kind="view"
          icon="card"
          label={`Thẻ −${peekPenalty}`}
          a11y={`Xem thẻ công thức, trừ ${peekPenalty} điểm`}
          disabled={!canPeek}
          onPress={onPeek}
        />
      )}
      <RoundButton
        kind="view"
        icon="pause"
        label="Tạm dừng"
        a11y="Tạm dừng"
        onPress={onPause}
      />
    </View>
  );
});
