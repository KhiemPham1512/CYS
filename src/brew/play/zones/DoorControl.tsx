// Nút mở/đóng cửa tủ, cửa kéo, nắp khay (chỉ độ khó có manualDoors). Đang mở thì thanh chạy dần tới giới hạn bị trừ điểm.
import { View } from "react-native";
import { Pressable } from "../../../ui/Pressable";
import { Text } from "../../../ui/Text";
import type { DoorId, GameAction, GameState } from "../../engine/types";
import { zs } from "./styles";

export function doorLabel(door: DoorId): string {
  switch (door) {
    case "cua_tu_da":
      return "cửa tủ đá";
    case "cua_ngan_sot":
      return "cửa kéo ngăn sốt";
    case "cua_tu_lanh":
      return "cửa tủ lạnh";
    case "cua_tu_dong":
      return "cửa tủ đông";
    case "cua_tu_tra_trai":
      return "cửa kéo trái tủ trà";
    case "cua_tu_tra_phai":
      return "cửa kéo phải tủ trà";
    default:
      return `nắp khay ${Number(door.slice("nap_khay_".length)) + 1}`;
  }
}

export const isOpen = (s: GameState, door: DoorId) =>
  s.openDoors[door] !== undefined;

export function DoorControl({
  state,
  door,
  dispatch,
}: {
  state: GameState;
  door: DoorId;
  dispatch: (a: GameAction) => void;
}) {
  const open = isOpen(state, door);
  const at = state.openDoors[door] ?? state.now;
  const limit = state.config.doorOpenLimitMs || 1;
  const used = Math.min(1, (state.now - at) / limit);
  const label = doorLabel(door);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${open ? "Đóng" : "Mở"} ${label}`}
      onPress={() => dispatch({ type: "door", door, open: !open })}
      style={[zs.secondary, open && zs.on]}
    >
      <Text style={zs.secondaryText}>{open ? "Đóng" : "Mở"}</Text>
      {open && (
        <View style={[zs.track, { alignSelf: "stretch", marginTop: 3 }]}>
          <View
            style={[
              zs.fill,
              used > 0.7 && zs.warn,
              { width: `${Math.round(used * 100)}%` },
            ]}
          />
        </View>
      )}
    </Pressable>
  );
}
