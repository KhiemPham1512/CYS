// Màn xem thử khi phát triển (web, __DEV__): mỗi phần game tự vẽ bản xem thử của mình bằng dữ liệu hư cấu.
// Không phần nào sửa file này; mỗi phần chỉ sửa file *Preview của mình.
import { ScrollView } from "react-native";
import { Text } from "../../ui/Text";
import { ArtPreview } from "../art/ArtPreview";
import { CharPreview } from "../characters/CharPreview";
import { ZonePreview } from "../play/zones/ZonePreview";
import { PlayPreview } from "../play/PlayPreview";
import { AudioPreview } from "../audio/AudioPreview";
import { ShellPreview } from "../shell/ShellPreview";
import { BookPreview } from "../../recipes/BookPreview";
import { Scene3DPreview } from "../three/Scene3DPreview";

const VIEWS: Record<string, () => React.ReactElement> = {
  art: ArtPreview,
  chars: CharPreview,
  zones: ZonePreview,
  play: PlayPreview,
  audio: AudioPreview,
  shell: ShellPreview,
  book: BookPreview,
  "3d": Scene3DPreview,
};

export function BrewDevPreview({ view }: { view: string }) {
  const View = VIEWS[view];
  if (!View) return <Text>?brewdev= {Object.keys(VIEWS).join(" | ")}</Text>;
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
      <View />
    </ScrollView>
  );
}
