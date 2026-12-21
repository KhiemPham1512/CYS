// Bản xem thử của phiên G9 (mở bằng ?brewdev=audio trên web khi phát triển): thử từng hiệu ứng và từng bài nhạc.
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import type { MusicTrack, SfxName } from "../engine/types";
import {
  playMusic,
  playSfx,
  setAudioSettings,
  stopMusic,
  unlockAudio,
  type AudioSettings,
} from "./index";
import { SFX_PRESETS } from "./presets";

const TRACKS: Record<MusicTrack, string> = {
  splash: "Màn chờ",
  lofi: "Lofi",
  vpop: "V-pop",
  fantasyMeadow: "Đồng quê",
  fantasyEast: "Phương Đông",
  fantasyJapan: "Nhật",
  synthSpace: "Vũ trụ",
  jpopFast: "J-pop nhanh",
  jpopGroove: "J-pop groove",
  jpopBallad: "J-pop ballad",
  vpopEdm: "V-pop EDM",
  vpopBolero: "Bolero",
  vpopChill: "V-pop chill",
  result: "Kết ca",
};

function Btn({
  label,
  onPress,
  on,
}: {
  label: string;
  onPress: () => void;
  on?: boolean;
}) {
  return (
    <Pressable
      onPress={() => {
        unlockAudio();
        onPress();
      }}
      style={{
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: "#8a8a8a",
        backgroundColor: on ? "#dfeee2" : "transparent",
      }}
    >
      <Text>{label}</Text>
    </Pressable>
  );
}

export function AudioPreview() {
  const [s, setS] = useState<AudioSettings>({
    music: true,
    sfx: true,
    volume: 0.8,
  });
  const update = (next: AudioSettings) => {
    setS(next);
    setAudioSettings(next);
  };
  const row = { flexDirection: "row", flexWrap: "wrap", gap: 8 } as const;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Text style={{ fontWeight: "700" }}>Hiệu ứng</Text>
      <View style={row}>
        {(Object.keys(SFX_PRESETS) as SfxName[]).map((n) => (
          <Btn key={n} label={n} onPress={() => playSfx(n)} />
        ))}
      </View>
      <Text style={{ fontWeight: "700" }}>Nhạc</Text>
      <View style={row}>
        {(Object.keys(TRACKS) as MusicTrack[]).map((t) => (
          <Btn key={t} label={TRACKS[t]} onPress={() => playMusic(t)} />
        ))}
        <Btn label="Dừng nhạc" onPress={stopMusic} />
      </View>
      <Text style={{ fontWeight: "700" }}>Cài đặt</Text>
      <View style={row}>
        <Btn
          label="Bật nhạc"
          on={s.music}
          onPress={() => update({ ...s, music: !s.music })}
        />
        <Btn
          label="Bật hiệu ứng"
          on={s.sfx}
          onPress={() => update({ ...s, sfx: !s.sfx })}
        />
        <Btn
          label="Âm lượng −"
          onPress={() => update({ ...s, volume: Math.max(0, s.volume - 0.2) })}
        />
        <Btn
          label="Âm lượng +"
          onPress={() => update({ ...s, volume: Math.min(1, s.volume + 0.2) })}
        />
        <Text>{Math.round(s.volume * 100)}%</Text>
      </View>
    </ScrollView>
  );
}
