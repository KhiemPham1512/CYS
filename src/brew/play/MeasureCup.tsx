import { Animated, View } from "react-native";
import { Text } from "../../ui/Text";
import { GAME, GAME_FONT } from "./gameTheme";
import { MEASURE_STEP, type CupCc } from "./measure";

const BORDER = 2.5;
const LABEL_H = 16;
const LABEL_EVERY: Record<CupCc, number> = { 50: 10, 100: 20, 500: 100 };

export function MeasureCup({
  size,
  level,
  color,
  target,
  width,
  height,
  marks = false,
}: {
  size: CupCc;
  level: number | Animated.Value;
  color: string;
  target?: number;
  width: number;
  height: number;
  marks?: boolean;
}) {
  const inner = height - BORDER * 2;
  const y = (v: number) => (Math.min(v, size) / size) * inner;
  const ticks: number[] = [];
  if (marks)
    for (let v = MEASURE_STEP[size]; v < size; v += MEASURE_STEP[size])
      ticks.push(v);
  return (
    <View
      pointerEvents="none"
      style={{
        width,
        height,
        borderWidth: BORDER,
        borderColor: GAME.ink,
        borderTopLeftRadius: 4,
        borderTopRightRadius: 4,
        borderBottomLeftRadius: width / 6,
        borderBottomRightRadius: width / 6,
        overflow: "hidden",
        backgroundColor: "rgba(255,255,255,0.9)",
      }}
    >
      <Animated.View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: inner,
          backgroundColor: color,
          transform: [
            {
              translateY:
                typeof level === "number"
                  ? inner - y(level)
                  : level.interpolate({
                      inputRange: [0, size],
                      outputRange: [inner, 0],
                      extrapolate: "clamp",
                    }),
            },
          ],
        }}
      />
      {ticks.map((v) => {
        const labelled = v % LABEL_EVERY[size] === 0;
        return (
          <View
            key={v}
            style={{
              position: "absolute",
              left: 0,
              bottom: y(v) - LABEL_H / 2,
              height: LABEL_H,
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
            }}
          >
            <View
              style={{
                width: labelled ? width * 0.22 : width * 0.11,
                height: 2,
                backgroundColor: GAME.ink,
              }}
            />
            {labelled && (
              <Text
                maxFontSizeMultiplier={1}
                style={{
                  paddingHorizontal: 3,
                  borderRadius: 4,
                  fontFamily: GAME_FONT.semi,
                  fontSize: 12,
                  lineHeight: 15,
                  color: GAME.ink,
                  backgroundColor: "rgba(255,255,255,0.8)",
                }}
              >
                {v}
              </Text>
            )}
          </View>
        );
      })}
      {target !== undefined && (
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: y(target) - 2,
            height: 4,
            backgroundColor: GAME.mint,
            borderTopWidth: 1,
            borderBottomWidth: 1,
            borderColor: GAME.ink,
          }}
        />
      )}
    </View>
  );
}
