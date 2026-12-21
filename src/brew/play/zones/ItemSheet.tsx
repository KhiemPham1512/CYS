// Bảng nổi ở đáy khu: chọn nguyên liệu của trạm vừa chạm, rồi nhập lượng theo độ khó và gửi vào ly đang chọn.
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { CloseButton } from "../../../ui/CloseButton";
import { Pressable } from "../../../ui/Pressable";
import { Text } from "../../../ui/Text";
import { INGREDIENTS, type IngredientId } from "../../../recipes/ingredients";
import type { Amount } from "../../../recipes/types";
import { IngredientIcon } from "../../art";
import type { DoorId, GameAction, GameState } from "../../engine/types";
import { DoorControl } from "./DoorControl";
import {
  DISCRETE,
  planFor,
  quickAdd,
  selectedCup,
  toAction,
  type Into,
} from "./logic";
import { PourControl } from "./PourControl";
import { ScoopControl } from "./ScoopControl";
import { zs } from "./styles";

export type Panel = {
  title: string;
  items: IngredientId[];
  door?: DoorId; // cửa/nắp của trạm (chỉ hiện nút khi manualDoors)
};

export { quickAdd };

export function ItemSheet({
  state,
  dispatch,
  panel,
  onClose,
}: {
  state: GameState;
  dispatch: (a: GameAction) => void;
  panel: Panel;
  onClose: () => void;
}) {
  const single = panel.items.length === 1 ? panel.items[0] : undefined;
  const [picked, setPicked] = useState<IngredientId | undefined>(single);
  const [into, setInto] = useState<Into | undefined>(undefined);
  const mode = state.config.inputMode;
  const item = picked;
  // Khó: không gợi ý đích ly/ca, mặc định rót vào ly.
  const plan = item
    ? planFor(state, item, into ?? (mode === "free" ? "cup" : undefined))
    : undefined;
  const size = selectedCup(state)?.size ?? "M";

  const commit = (a: Amount) => {
    if (!item || !plan) return;
    dispatch(toAction(item, plan, a));
    onClose();
  };
  const pick = (id: IngredientId) => {
    const quick = quickAdd(state, id);
    if (quick) return dispatch(quick);
    setPicked(id);
    setInto(undefined);
  };

  return (
    // Máy thấp: bảng không cao quá vùng chứa (đầu bảng bị che), phần thân cuộn được.
    <View style={[zs.sheet, { maxHeight: "100%" }]}>
      <View style={zs.sheetHead}>
        {item && !single && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Chọn nguyên liệu khác"
            onPress={() => setPicked(undefined)}
            style={zs.secondary}
          >
            <Text style={zs.secondaryText}>‹</Text>
          </Pressable>
        )}
        {item && <IngredientIcon id={item} size={32} />}
        <Text style={zs.sheetTitle} numberOfLines={2}>
          {item ? INGREDIENTS[item].name : panel.title}
        </Text>
        {state.config.manualDoors && panel.door && (
          <DoorControl state={state} door={panel.door} dispatch={dispatch} />
        )}
        <CloseButton onPress={onClose} />
      </View>

      <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 8 }}>
        {!item && (
          <ScrollView style={{ maxHeight: 170 }} nestedScrollEnabled>
            <View style={zs.row}>
              {panel.items.map((id) => (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  accessibilityLabel={INGREDIENTS[id].name}
                  onPress={() => pick(id)}
                  style={zs.item}
                >
                  <IngredientIcon id={id} size={34} />
                  <Text style={zs.itemText} numberOfLines={2}>
                    {INGREDIENTS[id].name}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        )}

        {item && plan && plan.kind === "pour" && (
          <View style={zs.row}>
            {(["cup", "pitcher"] as const).map((k) => (
              <Pressable
                key={k}
                accessibilityRole="radio"
                accessibilityState={{ selected: plan.into === k }}
                accessibilityLabel={
                  k === "cup" ? "Rót vào ly" : "Đong vào ca trà"
                }
                onPress={() => setInto(k)}
                style={[zs.secondary, plan.into === k && zs.on]}
              >
                <Text style={zs.secondaryText}>
                  {k === "cup" ? "Vào ly" : "Vào ca trà"}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        {item &&
          plan &&
          (DISCRETE.includes(plan.unit) ? (
            <ScoopControl
              key={item}
              plan={plan}
              size={size}
              mode={mode}
              onCommit={commit}
            />
          ) : (
            <PourControl
              key={item}
              plan={plan}
              size={size}
              mode={mode}
              onCommit={commit}
            />
          ))}
      </ScrollView>
    </View>
  );
}
