// Nhập lượng đếm được (vá, miếng, lát, viên, tấm). Dễ: nút số. Vừa/Khó: chạm mỗi lần một vá (vá có nút nửa vá), rồi Xong.
// Vừa hiện lượng Công thức đòi; Khó chỉ hiện số đã múc.
import { useState } from "react";
import { View } from "react-native";
import { Pressable } from "../../../ui/Pressable";
import { Text } from "../../../ui/Text";
import type { Amount, Size, Unit } from "../../../recipes/types";
import type { InputMode } from "../../engine/types";
import { amountLabel, chipsFor, num, unitText, type Plan } from "./logic";
import { zs } from "./styles";

export function AmountChips({
  plan,
  size,
  onCommit,
}: {
  plan: Plan;
  size: Size;
  onCommit: (a: Amount) => void;
}) {
  return (
    <View style={zs.row}>
      {chipsFor(plan, size).map((a) => {
        const label = amountLabel(a);
        return (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={() => onCommit(a)}
            style={zs.secondary}
          >
            <Text style={zs.secondaryText}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ScoopControl({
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
  const [count, setCount] = useState(0);
  if (mode === "buttons")
    return <AmountChips plan={plan} size={size} onCommit={onCommit} />;
  const unit = plan.unit as Unit;
  const u = unitText(unit);
  const t = plan.target;
  return (
    <View style={{ gap: 8 }}>
      <Text style={zs.ink}>
        Đã cho: {num(count)} {u}
        {mode === "guided" && t && "n" in t ? `  ·  cần ${amountLabel(t)}` : ""}
      </Text>
      <View style={zs.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Thêm 1 ${u}`}
          onPress={() => setCount((c) => c + 1)}
          style={[zs.secondary, { minWidth: 88 }]}
        >
          <Text style={zs.secondaryText}>+1 {u}</Text>
        </Pressable>
        {unit === "va" && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Thêm nửa vá"
            onPress={() => setCount((c) => c + 0.5)}
            style={zs.secondary}
          >
            <Text style={zs.secondaryText}>+½</Text>
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Làm lại từ 0"
          disabled={count === 0}
          onPress={() => setCount(0)}
          style={[zs.secondary, count === 0 && zs.disabled]}
        >
          <Text style={zs.secondaryText}>Về 0</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Cho ${num(count)} ${u} vào`}
          disabled={count === 0}
          onPress={() => onCommit({ n: count, unit })}
          style={[zs.primary, count === 0 && zs.disabled]}
        >
          <Text style={zs.primaryText}>Xong</Text>
        </Pressable>
      </View>
    </View>
  );
}
