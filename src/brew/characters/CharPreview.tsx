// Bản xem thử khách (mở bằng ?brewdev=chars trên web khi phát triển): mọi khách 3D theo từng tâm trạng.
import { useState } from "react";
import { View } from "react-native";
import { useTheme } from "../../theme/ThemeContext";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import type { Customer, Mood } from "../engine/types";
import { CustomerBand3D } from "../three/customer/CustomerBand3D";
import { ROSTER } from "./roster";

const MOODS: Mood[] = ["calm", "happy", "impatient", "angry", "huh", "crying"];
const PER_ROW = 5;
const W = 130;

export function CharPreview() {
  const { palette } = useTheme();
  const [mood, setMood] = useState<Mood>("calm");
  const [round, setRound] = useState(0);
  const [alert, setAlert] = useState(false);
  const rows = Array.from(
    { length: Math.ceil(ROSTER.length / PER_ROW) },
    (_, r) => ROSTER.slice(r * PER_ROW, (r + 1) * PER_ROW)
  );
  return (
    <View style={{ padding: 16, gap: 12 }}>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        {MOODS.map((m) => (
          <Pressable
            key={m}
            onPress={() => setMood(m)}
            style={{ padding: 8, borderWidth: m === mood ? 2 : 1 }}
          >
            <Text>{m}</Text>
          </Pressable>
        ))}
        <Pressable
          onPress={() => setRound((r) => r + 1)}
          style={{ padding: 8 }}
        >
          <Text>Cho khách tới lại</Text>
        </Pressable>
        <Pressable onPress={() => setAlert((a) => !a)} style={{ padding: 8 }}>
          <Text>Nhún "!": {alert ? "bật" : "tắt"}</Text>
        </Pressable>
      </View>
      {rows.map((row, r) => {
        const customers: Customer[] = row.map((c) => ({
          id: `${c.id}${round}`,
          characterId: c.id,
          special: c.special,
          state: "ordering",
          mood,
          arrivedAt: 0,
          patienceMs: 1,
          orderId: "",
        }));
        return (
          <View key={r}>
            <View style={{ flexDirection: "row" }}>
              {row.map((c) => (
                <Text key={c.id} style={{ width: W, textAlign: "center" }}>
                  {c.name}
                  {c.special ? " ★" : ""}
                </Text>
              ))}
            </View>
            <View style={{ width: W * PER_ROW, height: W * 0.9 }}>
              <CustomerBand3D
                customers={customers}
                slots={PER_ROW}
                slotW={W}
                width={W * PER_ROW}
                height={W * 0.9}
                alerts={alert ? customers.map((x) => x.id) : []}
                capColor={palette.accentDeep}
                reduceMotion={false}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}
