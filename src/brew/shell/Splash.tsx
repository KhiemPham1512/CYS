// Màn chờ: tên game như tem dán ly, từng chữ rơi xuống dán vào một lần (không lặp). Chạm để bắt đầu:
// mở khóa âm thanh (web chặn tự phát) rồi bật nhạc màn chờ.
import { useEffect, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { themedStyles } from "../../theme/themedStyles";
import type { Palette } from "../../theme/themes";
import { fontFamily, useReduceMotion } from "../../ui/motion";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import { CupStackArt } from "../art";
import { playMusic, unlockAudio } from "../audio";

const WORDS = ["Pha", "Lẹ", "Kẻo", "Trễ"];
const TILT = [-6, 4, -3, 5]; // độ nghiêng của từng chữ khi dán xong

export function Splash({ onStart }: { onStart: () => void }) {
  const { top, bottom } = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const drops = useRef(
    WORDS.map(() => new Animated.Value(reduce ? 1 : 0))
  ).current;

  useEffect(() => {
    if (reduce) return;
    Animated.stagger(
      140,
      drops.map((v) =>
        Animated.timing(v, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.back(1.6)),
          useNativeDriver: true,
        })
      )
    ).start();
  }, [reduce, drops]);

  const start = () => {
    unlockAudio();
    playMusic("splash");
    onStart();
  };

  return (
    <Pressable
      onPress={start}
      accessibilityRole="button"
      accessibilityLabel="Pha Lẹ Kẻo Trễ. Chạm để bắt đầu"
      style={[
        styles.root,
        { paddingTop: top + 24, paddingBottom: bottom + 32 },
      ]}
    >
      <View style={styles.label}>
        {[0, 2].map((row) => (
          <View key={row} style={styles.row}>
            {WORDS.slice(row, row + 2).map((w, k) => {
              const i = row + k;
              const v = drops[i];
              return (
                <Animated.Text
                  key={w}
                  style={[
                    styles.word,
                    {
                      opacity: v,
                      transform: [
                        {
                          translateY: v.interpolate({
                            inputRange: [0, 1],
                            outputRange: [-60, 0],
                          }),
                        },
                        { rotate: `${TILT[i]}deg` },
                      ],
                    },
                  ]}
                >
                  {w}
                </Animated.Text>
              );
            })}
          </View>
        ))}
      </View>
      <View style={styles.cups} aria-hidden>
        <CupStackArt size="M" width={64} />
        <CupStackArt size="L" width={76} />
      </View>
      <Text style={styles.hint}>Chạm để bắt đầu</Text>
    </Pressable>
  );
}

const styles = themedStyles((c: Palette) => ({
  root: {
    flex: 1,
    backgroundColor: c.bg,
    alignItems: "center",
    justifyContent: "center",
    gap: 32,
  },
  // Tem dán ly: nền trắng, viền nét đứt màu nhấn, góc 8 như tem in thật.
  label: {
    backgroundColor: c.surface,
    borderColor: c.accent,
    borderWidth: 2,
    borderStyle: "dashed",
    borderRadius: 8,
    paddingVertical: 18,
    paddingHorizontal: 28,
    gap: 4,
    transform: [{ rotate: "-2deg" }],
  },
  row: { flexDirection: "row", justifyContent: "center", gap: 14 },
  word: {
    fontFamily: fontFamily.bold,
    fontSize: 46,
    lineHeight: 60,
    color: c.accentDeep,
  },
  cups: { flexDirection: "row", alignItems: "flex-end", gap: 12 },
  hint: { fontSize: 16, fontWeight: "600", color: c.muted },
}));
