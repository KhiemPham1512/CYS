import Svg, { Line } from "react-native-svg";
import { Pressable } from "../../ui/Pressable";
import { ACTION, GAME } from "./gameTheme";
import { X_SIZE } from "./useDragPour";

export function DropX({
  label,
  left,
  top,
  onPress,
}: {
  label: string;
  left: number;
  top: number;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        position: "absolute",
        left,
        top,
        width: X_SIZE,
        height: X_SIZE,
        borderRadius: X_SIZE / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: ACTION.discard,
        borderWidth: 3,
        borderColor: GAME.surface,
      }}
    >
      <Svg width={32} height={32} viewBox="0 0 24 24">
        {[
          [5, 19],
          [19, 5],
        ].map(([a, b]) => (
          <Line
            key={a}
            x1={a}
            y1={5}
            x2={b}
            y2={19}
            stroke={GAME.surface}
            strokeWidth={3.2}
            strokeLinecap="round"
          />
        ))}
      </Svg>
    </Pressable>
  );
}
