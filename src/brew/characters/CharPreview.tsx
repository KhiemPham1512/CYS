// Bản xem thử của phiên G7 (mở bằng ?brewdev=chars trên web khi phát triển): mọi khách × mọi tâm trạng.
import { useState } from "react";
import { View } from "react-native";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import type { Mood } from "../engine/types";
import { CustomerSprite } from "./CustomerSprite";
import { OrderWindowArt, windowInner } from "./OrderWindowArt";
import { ROSTER } from "./roster";

const MOODS: Mood[] = ["calm", "happy", "impatient", "angry", "huh", "crying"];
const W = 120;

export function CharPreview() {
  const [round, setRound] = useState(0);
  const inner = windowInner(W);
  return (
    <View style={{ padding: 16, gap: 16 }}>
      <Pressable
        onPress={() => setRound((r) => r + 1)}
        style={{ alignSelf: "flex-start", padding: 10 }}
      >
        <Text>Cho khách tới lại</Text>
      </Pressable>
      <View style={{ flexDirection: "row", gap: 8, marginLeft: 130 }}>
        {MOODS.map((m) => (
          <Text key={m} style={{ width: W, textAlign: "center" }}>
            {m}
          </Text>
        ))}
      </View>
      {ROSTER.map((c) => (
        <View
          key={c.id + round}
          style={{ flexDirection: "row", gap: 8, alignItems: "center" }}
        >
          <Text style={{ width: 122 }}>
            {c.name}
            {c.special ? " ★" : ""}
            {"\n"}
            {c.id}
          </Text>
          {MOODS.map((m) => (
            <OrderWindowArt key={m} width={W}>
              <CustomerSprite characterId={c.id} mood={m} size={inner.height} />
            </OrderWindowArt>
          ))}
        </View>
      ))}
    </View>
  );
}
