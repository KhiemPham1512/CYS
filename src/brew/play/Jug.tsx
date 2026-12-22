// Ca trà 2D có vạch ml: dùng khi đang cầm trên tay (múc, kéo) và ở màn rót theo vạch ly.
import { Animated, View } from "react-native";
import { Text } from "../../ui/Text";
import { GAME, GAME_FONT } from "./gameTheme";

export const JUG_W = 92;
export const JUG_H = 148;
const TICK_H = 16;

export function Jug({
  ml,
  max,
  color,
  target,
  handleLeft = false,
}: {
  ml: number | Animated.Value; // Animated: mực đang dâng, không vẽ lại
  max: number;
  color: string;
  target?: number; // vạch đích; Khó không có
  handleLeft?: boolean; // quai bên trái khi rót sang ly bên phải
}) {
  const inner = JUG_H - 8;
  const y = (v: number) => (Math.min(v, max) / max) * inner;
  const ticks: number[] = [];
  for (let v = 50; v < max; v += 50) ticks.push(v);
  return (
    <View style={{ width: JUG_W, height: JUG_H }} pointerEvents="none">
      {/* Quai ca */}
      <View
        style={{
          position: "absolute",
          [handleLeft ? "left" : "right"]: 0,
          top: 34,
          width: 24,
          height: 66,
          borderWidth: 6,
          borderColor: "rgba(255,255,255,0.95)",
          borderRadius: 12,
        }}
      />
      <View
        style={{
          marginLeft: handleLeft ? 16 : 0,
          width: JUG_W - 16,
          height: JUG_H,
          borderWidth: 2.5,
          borderColor: GAME.ink,
          borderTopLeftRadius: 4,
          borderTopRightRadius: 4,
          borderBottomLeftRadius: 14,
          borderBottomRightRadius: 14,
          overflow: "hidden",
          backgroundColor: "rgba(255,255,255,0.88)",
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
                  typeof ml === "number"
                    ? inner - y(ml)
                    : ml.interpolate({
                        inputRange: [0, max],
                        outputRange: [inner, 0],
                        extrapolate: "clamp",
                      }),
              },
            ],
          }}
        />
        {ticks.map((v) => (
          <View
            key={v}
            style={{
              position: "absolute",
              left: 0,
              bottom: y(v) - TICK_H / 2,
              flexDirection: "row",
              alignItems: "center",
              height: TICK_H, // Android cắt chữ tràn khỏi khung thấp hơn dòng
            }}
          >
            <View
              style={{
                width: v % 100 ? 8 : 16,
                height: 2,
                backgroundColor: GAME.ink,
              }}
            />
            {v % 100 === 0 && (
              <Text
                maxFontSizeMultiplier={1}
                style={{
                  marginLeft: 4,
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
        ))}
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
    </View>
  );
}
