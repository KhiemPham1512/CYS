// Nhập lượng rót (vạch ly, cc, ml, g). Dễ: nút số. Vừa: giữ để rót, có vạch đích nét đứt + số đang rót.
// Khó: giữ để rót, chỉ thấy vạch chia của thước. Giữ nhiều lần để rót thêm, Xong mới gửi một lần.
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Pressable } from "../../../ui/Pressable";
import { Text } from "../../../ui/Text";
import { useTheme } from "../../../theme/ThemeContext";
import type { Amount, Size } from "../../../recipes/types";
import { CUP_FULL_MARK, type InputMode } from "../../engine/types";
import { AmountChips } from "./ScoopControl";
import {
  amountLabel,
  gaugeMax,
  holdAmount,
  POUR_SECONDS,
  type Plan,
} from "./logic";
import { zs } from "./styles";

const GAUGE_H = 132;

function targetValue(a: Amount | undefined, size: Size): number | undefined {
  if (!a) return undefined;
  if ("n" in a) return a.n;
  return "mark" in a ? a.mark : CUP_FULL_MARK[size];
}

export function PourControl({
  plan,
  size,
  mode,
  onCommit,
}: {
  plan: Plan;
  size: Size;
  mode: InputMode;
  onCommit: (a: Amount) => void;
}) {
  const { palette } = useTheme();
  const max = gaugeMax(plan, size);
  const [v, setV] = useState(0);
  const vRef = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  useEffect(() => () => clearInterval(timer.current), []);
  // Đổi ly/ca hoặc đơn vị: thước khác, rót lại từ 0.
  useEffect(() => {
    vRef.current = 0;
    setV(0);
  }, [plan.unit, plan.into]);

  if (mode === "buttons")
    return <AmountChips plan={plan} size={size} onCommit={onCommit} />;

  const start = () => {
    clearInterval(timer.current);
    let last = Date.now();
    timer.current = setInterval(() => {
      const now = Date.now();
      vRef.current = Math.min(
        max,
        vRef.current + ((now - last) / 1000) * (max / POUR_SECONDS)
      );
      last = now;
      setV(vRef.current);
    }, 50);
  };
  const stop = () => {
    clearInterval(timer.current);
    timer.current = undefined;
  };
  const reset = () => {
    vRef.current = 0;
    setV(0);
  };

  const amount = holdAmount(plan, v, size);
  const t = mode === "guided" ? targetValue(plan.target, size) : undefined;
  const tickStep = max > 200 ? 100 : 10;
  const ticks: number[] = [];
  for (let k = tickStep; k < max; k += tickStep) ticks.push(k);
  const y = (val: number) => GAUGE_H - (val / max) * GAUGE_H;
  const empty = v < 1;

  return (
    <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-end" }}>
      <View
        role="img"
        aria-label={
          mode === "guided" ? `Đang rót ${amountLabel(amount)}` : "Thước rót"
        }
        style={{
          width: 56,
          height: GAUGE_H,
          borderWidth: 1.5,
          borderColor: palette.ink,
          borderRadius: 6,
          overflow: "hidden",
          backgroundColor: palette.surface,
        }}
      >
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: (v / max) * GAUGE_H,
            backgroundColor: palette.accent,
            opacity: 0.55,
          }}
        />
        {ticks.map((k) => (
          <View
            key={k}
            style={{
              position: "absolute",
              left: 0,
              width: k % (tickStep * 5) === 0 ? 24 : 12,
              top: y(k),
              height: 1,
              backgroundColor: palette.ink,
            }}
          />
        ))}
        {t !== undefined && (
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: Math.max(0, y(t) - 1),
              borderTopWidth: 2,
              borderStyle: "dashed",
              borderColor: palette.accentDeep,
            }}
          />
        )}
      </View>
      <View style={{ flex: 1, gap: 8 }}>
        {mode === "guided" && (
          <Text style={zs.ink}>
            {amountLabel(amount)}
            {plan.target ? `  ·  cần ${amountLabel(plan.target)}` : ""}
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Giữ để rót"
          onPressIn={start}
          onPressOut={stop}
          style={[zs.secondary, { minHeight: 56 }]}
        >
          <Text style={zs.secondaryText}>Giữ để rót</Text>
        </Pressable>
        <View style={zs.row}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Rót lại từ 0"
            disabled={empty}
            onPress={reset}
            style={[zs.secondary, empty && zs.disabled]}
          >
            <Text style={zs.secondaryText}>Về 0</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Xong, rót vào"
            disabled={empty}
            onPress={() => onCommit(amount)}
            style={[zs.primary, { flex: 1 }, empty && zs.disabled]}
          >
            <Text style={zs.primaryText}>Xong</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
