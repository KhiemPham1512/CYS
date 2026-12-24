// Nhãn nổi của khay/hộp topping đang múc: tên, số vá đã cho, nút ½ (hoặc nước đào của lon đào miếng).
import { View } from "react-native";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import { ACTION, GAME, GAME_FONT } from "./gameTheme";

export const SCOOP_W = 212;
export const SCOOP_H = 48;

export function ScoopPill({
  name,
  count,
  button,
  left,
  top,
  align = "center",
}: {
  name: string;
  count: string;
  button?: { label: string; a11y: string; onPress: () => void };
  left: number;
  top: number;
  align?: "center" | "flex-end";
}) {
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left,
        top,
        width: SCOOP_W,
        height: SCOOP_H,
        alignItems: align,
      }}
    >
      <View
        pointerEvents="box-none"
        style={{
          flexDirection: "row",
          alignItems: "center",
          height: SCOOP_H,
          maxWidth: SCOOP_W,
          paddingLeft: 12,
          paddingRight: button ? 2 : 12,
          gap: 8,
          borderRadius: SCOOP_H / 2,
          backgroundColor: GAME.ink,
        }}
      >
        <View
          pointerEvents="none"
          accessibilityLiveRegion="polite"
          style={{ flexShrink: 1 }}
        >
          <Text
            numberOfLines={1}
            maxFontSizeMultiplier={1.1}
            style={{ fontSize: 12, lineHeight: 16, color: GAME.surface }}
          >
            {name}
          </Text>
          <Text
            maxFontSizeMultiplier={1.1}
            style={{
              fontFamily: GAME_FONT.bold,
              fontSize: 16,
              lineHeight: 21,
              color: GAME.surface,
            }}
          >
            {count}
          </Text>
        </View>
        {button && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={button.a11y}
            onPress={button.onPress}
            style={{
              minWidth: 44,
              height: 44,
              paddingHorizontal: 10,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 22,
              backgroundColor: ACTION.tool,
            }}
          >
            <Text
              maxFontSizeMultiplier={1.1}
              style={{
                fontFamily: GAME_FONT.bold,
                fontSize: 18,
                lineHeight: 24,
                color: GAME.ink,
              }}
            >
              {button.label}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
