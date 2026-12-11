import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { Glyph } from "../ui/icons";
import { Pressable } from "../ui/Pressable";
import { GUIDE_VIDEOS, type GuideVideoKey } from "./videos";

// Clip trong khung minh họa: không tiếng, lặp. Giảm chuyển động thì không tự chạy, có nút Phát/Tạm dừng.
// Nút nằm ngoài lớp pointerEvents="none" của khung nên bấm được; chạm chỗ khác trên khung vẫn lật trang.
export function GuideVideo({
  name,
  autoPlay,
  ink,
  scrim,
}: {
  name: GuideVideoKey;
  autoPlay: boolean;
  ink: string;
  scrim: string;
}) {
  const player = useVideoPlayer(GUIDE_VIDEOS[name], (p) => {
    p.loop = true;
    p.muted = true;
  });
  // Phát sau khi gắn: trên web play() ngay lúc tạo player (chưa có thẻ <video>) không có tác dụng.
  useEffect(() => {
    if (autoPlay) player.play();
  }, [player, autoPlay]);
  const { isPlaying } = useEvent(player, "playingChange", {
    isPlaying: player.playing,
  });

  return (
    <View style={styles.fill}>
      {/* View video gốc (Android) giữ cú chạm: bọc lớp không nhận chạm để khung vẫn lật trang. */}
      <View style={styles.fill} pointerEvents="none">
        <VideoView
          player={player}
          style={styles.video}
          contentFit="contain"
          nativeControls={false}
        />
      </View>
      {autoPlay ? null : (
        <Pressable
          onPress={() => (isPlaying ? player.pause() : player.play())}
          style={[styles.toggle, { backgroundColor: scrim }]}
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? "Tạm dừng video" : "Phát video"}
        >
          <Glyph name={isPlaying ? "pause" : "play"} color={ink} size={22} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 16,
    overflow: "hidden",
  },
  // Web: <video> là phần tử thay thế, top/left/right/bottom không kéo giãn được nên đặt 100%.
  video: { width: "100%", height: "100%" },
  toggle: {
    position: "absolute",
    right: 12,
    bottom: 12,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
});
