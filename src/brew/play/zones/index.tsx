// Các khu quầy. Bản giữ chỗ; phiên G13b thay phần thân, giữ nguyên tên export.
import { View } from "react-native";
import { Text } from "../../../ui/Text";
import type { ZoneProps } from "../types";

const Stub = ({
  label,
  width,
  height,
}: {
  label: string;
  width: number;
  height: number;
}) => (
  <View
    style={{ width, height, alignItems: "center", justifyContent: "center" }}
  >
    <Text>{label}</Text>
  </View>
);

export const ColdZone = (p: ZoneProps) => (
  <Stub label="Tủ lạnh + tủ đông" {...p} />
);
export const IceCounterZone = (p: ZoneProps) => <Stub label="Bàn đá" {...p} />;
export const TeaZone = (p: ZoneProps) => (
  <Stub label="Tủ trà + máy ép" {...p} />
);
export const PearlTable = (p: ZoneProps) => (
  <Stub label="Bàn trân châu" {...p} />
);
