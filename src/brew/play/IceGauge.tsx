// Ly phóng to cạnh ly thật trong lúc giữ thùng đá: đá dâng từ mức đang có tới khi buông tay.
import { useEffect } from "react";
import { View } from "react-native";
import type { Cup } from "../engine/types";
import { GAME, GAME_FONT } from "./gameTheme";
import { RisingCup } from "./RisingCup";
import { RiseText, type Rise } from "./useRise";

export function IceGauge({
  cup,
  rise,
  target,
  showNumber,
  width,
  left,
  top,
}: {
  cup: Cup;
  rise: Rise;
  target?: number;
  showNumber: boolean;
  width: number;
  left: number;
  top: number;
}) {
  // Dâng sau khi ly phóng to đã lên hình.
  useEffect(() => {
    rise.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left,
        top,
        width,
        borderRadius: 16,
        backgroundColor: "rgba(255, 247, 236, 0.94)",
        borderWidth: 1.5,
        borderColor: GAME.ink,
      }}
    >
      <RisingCup
        cup={cup}
        step={{ kind: "ice", item: "da" }}
        value={rise.value}
        width={width - 3}
        targetMark={target}
      />
      {showNumber && (
        <RiseText
          rise={rise}
          target={target}
          maxFontSizeMultiplier={1.1}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 4,
            textAlign: "center",
            fontFamily: GAME_FONT.bold,
            fontSize: 15,
            lineHeight: 21,
            color: GAME.ink,
          }}
        />
      )}
    </View>
  );
}
