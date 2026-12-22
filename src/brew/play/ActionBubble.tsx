// Bong bóng Khuấy / Dầm / Lắc: hiện cạnh ly khi tới bước đó, bấm một cái là xong. Làm bước khác trước thì lõi tính là bỏ lỡ.
import { useEffect, useRef } from "react";
import { Animated } from "react-native";
import { loopNativeDriver, useReduceMotion } from "../../ui/motion";
import type { GameAction } from "../engine/types";
import type { pendingAction } from "./pour";
import { RoundButton } from "./RoundButton";

export const BUBBLE_W = 72;
export const BUBBLE_H = 84;

type Pending = NonNullable<ReturnType<typeof pendingAction>>;

const LABEL = { stir: "Khuấy", muddle: "Dầm", shake: "Lắc" } as const;

export function ActionBubble({
  action,
  left,
  top,
  dispatch,
}: {
  action: Pending;
  left: number;
  top: number;
  dispatch: (a: GameAction) => void;
}) {
  const reduceMotion = useReduceMotion();
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence(
        [1.12, 1].map((toValue) =>
          Animated.timing(pulse, {
            toValue,
            duration: 380,
            useNativeDriver: loopNativeDriver,
          })
        )
      )
    );
    loop.start();
    return () => {
      loop.stop();
      pulse.setValue(1);
    };
  }, [pulse, reduceMotion]);

  const inPitcher = action.into === "pitcher";
  const label = inPitcher ? "Khuấy ca" : LABEL[action.kind];
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={{
        position: "absolute",
        left,
        top,
        width: BUBBLE_W,
        alignItems: "center",
        transform: [{ scale: pulse }],
      }}
    >
      <RoundButton
        kind="tool"
        icon={action.kind}
        label={label}
        a11y={inPitcher ? "Khuấy đều ca trà" : `${label} ly đang chọn`}
        size={60}
        onPress={() =>
          dispatch(
            action.kind === "stir"
              ? { type: "stir", into: action.into ?? "cup" }
              : { type: action.kind }
          )
        }
      />
    </Animated.View>
  );
}
