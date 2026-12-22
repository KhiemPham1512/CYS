// Bảng ca trà của màn 3D (chạm ca trà): xem trong ca có gì, khuấy ca, đổ ca vào ly đang chọn.
import { ScrollView, View } from "react-native";
import { CloseButton } from "../../../ui/CloseButton";
import { Pressable } from "../../../ui/Pressable";
import { Text } from "../../../ui/Text";
import type { GameAction, GameState } from "../../engine/types";
import { HoldButton } from "./HoldButton";
import { pitcherText } from "./logic";
import { zs } from "./styles";

export function PitcherSheet({
  state,
  dispatch,
  onClose,
}: {
  state: GameState;
  dispatch: (a: GameAction) => void;
  onClose: () => void;
}) {
  return (
    <View style={[zs.sheet, { maxHeight: "100%" }]}>
      <View style={zs.sheetHead}>
        <Text style={zs.sheetTitle}>Ca trà</Text>
        <CloseButton onPress={onClose} />
      </View>
      {/* Vùng cảnh thấp (vivo): cuộn thay vì tràn khỏi thẻ, như ItemSheet. */}
      <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 8 }}>
        <Text style={zs.ink}>{pitcherText(state)}</Text>
        <View style={zs.row}>
          <HoldButton
            label="Khuấy ca"
            a11y="Khuấy đều ca trà"
            onDone={() => dispatch({ type: "stir", into: "pitcher" })}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Đổ ca trà vào ly"
            onPress={() => {
              dispatch({ type: "transfer" });
              onClose();
            }}
            style={zs.secondary}
          >
            <Text style={zs.secondaryText}>Đổ vào ly</Text>
          </Pressable>
        </View>
        <Text style={zs.muted}>
          Đong trà vào ca: chạm bình trà, chọn Vào ca trà.
        </Text>
      </ScrollView>
    </View>
  );
}
