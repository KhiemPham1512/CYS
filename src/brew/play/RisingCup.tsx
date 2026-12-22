// Ly CupArt phóng to có một lớp (trà hoặc đá) đang dâng: vẽ sẵn ly lúc đầy rồi hé dần từ đáy lên bằng transform,
// nên suốt lúc dâng không vẽ lại SVG.
import { useMemo } from "react";
import { Animated, View } from "react-native";
import { CupArt, cupArtY } from "../art";
import { CUP_FULL_MARK, type Cup, type PerformedStep } from "../engine/types";

export function RisingCup({
  cup,
  step,
  value,
  width,
  targetMark,
}: {
  cup: Cup;
  step: Omit<PerformedStep, "amount" | "at">; // lớp đang dâng
  value: Animated.Value; // vạch hiện tại (ml)
  width: number;
  targetMark?: number;
}) {
  const full = CUP_FULL_MARK[cup.size];
  const { kind, item } = step;
  const filled = useMemo<Cup>(
    () => ({
      ...cup,
      part: undefined,
      done: [
        ...cup.done,
        ...(cup.part ? [cup.part] : []),
        { kind, item, amount: { full: true }, at: 0 },
      ],
    }),
    [cup, kind, item]
  );
  // Khung che trượt xuống tới mặt nước, hình bên trong trượt ngược lại nên đứng yên.
  const y = (sign: 1 | -1) =>
    value.interpolate({
      inputRange: [0, full],
      outputRange: [0, full].map((ml) => sign * cupArtY(ml, full, width)),
    });
  const height = width * 1.5;
  return (
    <View style={{ width, height, overflow: "hidden" }}>
      <CupArt cup={cup} width={width} targetMark={targetMark} />
      <Animated.View
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width,
          height,
          overflow: "hidden",
          transform: [{ translateY: y(1) }],
        }}
      >
        <Animated.View style={{ transform: [{ translateY: y(-1) }] }}>
          <CupArt cup={filled} width={width} targetMark={targetMark} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}
