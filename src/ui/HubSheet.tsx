import { BlurView } from "expo-blur";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type RefObject,
} from "react";
import {
  Animated,
  AppState,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { HUB_SECTIONS, type HubKey } from "../navigation/tabs";
import { useTheme } from "../theme/ThemeContext";
import type { ThemeName } from "../theme/themes";
import {
  HUB_CENTER_FROM_BOTTOM,
  HUB_ICON,
  fanSpots,
  rayBetween,
  type Ray,
} from "./hubLayout";
import { Icon } from "./icons";
import { fontFamily, loopNativeDriver, useReduceMotion } from "./motion";

const AnimatedSvg = Animated.createAnimatedComponent(Svg);
const ITEMS = HUB_SECTIONS.flatMap((s) => s.items);
const STRIP_H = 24;
// Một vòng chảy = hạt chậm đi hết dải (hạt nhanh đi hai lần).
const FLOW_MS = 3000;
// Mỗi dải lóe tia điện một lần trong một vòng, các dải lệch giờ nhau.
const SPARK_MS = 10000;
// Hạt trên mỗi dải: pha xuất phát, tốc độ (số lần đi hết dải mỗi vòng), độ lượn ngang, cỡ.
// Ít hạt vì mỗi hạt là một view cập nhật mỗi khung: 9 hạt × 7 dải làm máy yếu (A22, 90 Hz) không kịp khung.
const PARTICLES = [
  { at: 0, speed: 1, sway: 3, size: 3.2 },
  { at: 0.17, speed: 2, sway: -2, size: 2 },
  { at: 0.33, speed: 1, sway: -4, size: 2.6 },
  { at: 0.5, speed: 2, sway: 2.5, size: 1.8 },
  { at: 0.67, speed: 1, sway: 3.5, size: 2.4 },
  { at: 0.83, speed: 1, sway: -2.5, size: 2.8 },
];
const STAGGER = 90;
const REVEAL_MS = 320;

// Bảng chức năng dạng quạt trên nút Hub, nền phía sau mờ nhẹ. Mở: dải nối chạy lần lượt từ Hub
// tới từng ô và rõ dần; đứng yên: hạt sáng (Hồng nơ: trái tim) chạy ra, thỉnh thoảng lóe tia điện (Hồng nơ: vệt lấp lánh).
// Số đỏ = việc đang chờ.
export function HubSheet({
  open,
  badges,
  onPick,
  onClose,
  blurTarget,
}: {
  open: boolean;
  badges: Partial<Record<HubKey, number>>;
  onPick: (key: HubKey) => void;
  onClose: () => void;
  blurTarget: RefObject<ComponentRef<typeof View> | null>; // nội dung phía sau cần làm mờ (Android)
}) {
  const { theme, palette } = useTheme();
  const reduce = useReduceMotion();
  const { bottom } = useSafeAreaInsets(); // TabBar đã đẩy lên theo thanh điều hướng
  const fade = useRef(new Animated.Value(0)).current;
  const reveal = useRef(ITEMS.map(() => new Animated.Value(0))).current;
  const flow = useRef(new Animated.Value(0)).current;
  const spark = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(open);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    if (!open) {
      const fadeOut = (delay: number) =>
        Animated.timing(fade, {
          toValue: 0,
          duration: reduce ? 1 : 180,
          delay,
          useNativeDriver: true,
        });
      // Đóng: dải rút ngược về Hub, ô mở sau thu trước, rồi nền tắt.
      const out = reduce
        ? fadeOut(0)
        : Animated.parallel([
            Animated.stagger(
              35,
              [...reveal].reverse().map((v) =>
                Animated.timing(v, {
                  toValue: 0,
                  duration: 200,
                  easing: Easing.in(Easing.quad),
                  useNativeDriver: true,
                })
              )
            ),
            fadeOut(260),
          ]);
      out.start(({ finished }) => finished && setMounted(false));
      return () => out.stop();
    }
    setMounted(true);
    Animated.timing(fade, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    }).start();
    if (reduce) {
      reveal.forEach((v) => v.setValue(1));
      return;
    }
    reveal.forEach((v) => v.setValue(0));
    flow.setValue(0);
    spark.setValue(0);
    const loop = (v: Animated.Value, ms: number) =>
      Animated.loop(
        Animated.timing(v, {
          toValue: 1,
          duration: ms,
          easing: Easing.linear,
          useNativeDriver: loopNativeDriver,
        })
      ); // chạy đến khi đóng Hub hoặc app ra nền (tắt màn hình cũng tính), không tự dừng giữa chừng
    let anims = [
      Animated.stagger(
        STAGGER,
        reveal.map((v) =>
          Animated.timing(v, {
            toValue: 1,
            duration: REVEAL_MS,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          })
        )
      ),
      loop(flow, FLOW_MS),
      loop(spark, SPARK_MS),
    ];
    anims.forEach((a) => a.start());
    const sub = AppState.addEventListener("change", (s) => {
      anims.forEach((a) => a.stop());
      if (s !== "active") return;
      // Quay lại app khi Hub còn mở: ô hiện đủ, hạt chạy tiếp.
      reveal.forEach((v) => v.setValue(1));
      anims = [loop(flow, FLOW_MS), loop(spark, SPARK_MS)];
      anims.forEach((a) => a.start());
    });
    return () => {
      sub.remove();
      anims.forEach((a) => a.stop());
    };
  }, [open, reduce, fade, reveal, flow, spark]);

  if (!mounted) return null;
  const hub = size && {
    x: size.w / 2,
    y: size.h - bottom - HUB_CENTER_FROM_BOTTOM,
  };
  const spots = size && hub ? fanSpots(size.w, hub, ITEMS.length) : [];
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { opacity: fade }]}
      pointerEvents={open ? "box-none" : "none"}
      onLayout={(e) =>
        setSize({
          w: e.nativeEvent.layout.width,
          h: e.nativeEvent.layout.height,
        })
      }
      accessibilityViewIsModal
    >
      <BlurView
        blurTarget={blurTarget}
        blurMethod="dimezisBlurViewSdk31Plus"
        intensity={15}
        tint="default"
        style={StyleSheet.absoluteFill}
      />
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Đóng chức năng"
      />
      {hub &&
        !reduce && // giảm chuyển động: chỉ có ô, không vẽ hạt
        spots.map((s, i) => (
          <Strip
            key={`strip-${ITEMS[i].key}`}
            ray={rayBetween(hub, s)}
            theme={theme}
            color={palette.accent}
            reveal={reveal[i]}
            flow={flow}
            spark={spark}
            index={i}
          />
        ))}
      {spots.map((s, i) => {
        const item = ITEMS[i];
        const badge = badges[item.key];
        const show = reveal[i].interpolate({
          inputRange: [0.7, 1],
          outputRange: [0, 1],
          extrapolate: "clamp",
        });
        return (
          <Animated.View
            key={item.key}
            style={[
              styles.tile,
              {
                left: s.x - TILE_W / 2,
                top: s.y - HUB_ICON / 2,
                opacity: show,
                transform: [
                  {
                    scale: show.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.85, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <Pressable
              style={({ pressed }) => [
                styles.press,
                {
                  opacity: item.soon ? 0.55 : 1,
                  transform: [{ scale: pressed ? 0.94 : 1 }],
                },
              ]}
              onPress={() => onPick(item.key)}
              disabled={item.soon}
              accessibilityRole="button"
              accessibilityLabel={
                item.soon
                  ? `${item.label} (sắp phát hành)`
                  : badge
                    ? `${item.label}, ${badge} việc chờ`
                    : item.label
              }
              aria-disabled={!!item.soon}
            >
              <View
                style={[
                  styles.box,
                  {
                    backgroundColor: palette.accentSoft,
                    borderColor: palette.line,
                    borderRadius: theme === "pink" ? 22 : 16,
                  },
                ]}
              >
                <Icon
                  name={item.key}
                  theme={theme}
                  color={palette.accentDeep}
                  size={26}
                />
                {!!badge && (
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor: palette.red,
                        borderColor: palette.surface,
                      },
                    ]}
                  >
                    <Text style={styles.badgeText}>{badge}</Text>
                  </View>
                )}
                {item.soon && (
                  // Gắn trên ô thay vì thêm dòng dưới nhãn: dòng thêm làm ô cao hơn và đè ô bên dưới (Xiaomi, chữ to).
                  <View
                    style={[
                      styles.soon,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.line,
                      },
                    ]}
                  >
                    <Text style={[styles.soonText, { color: palette.muted }]}>
                      Sắp có
                    </Text>
                  </View>
                )}
              </View>
              <Text
                style={[
                  styles.label,
                  { color: palette.ink, textShadowColor: palette.surface }, // quầng sáng giữ chữ dễ đọc trên nền mờ
                ]}
                numberOfLines={2}
              >
                {item.label}
              </Text>
            </Pressable>
          </Animated.View>
        );
      })}
    </Animated.View>
  );
}

// Một dải nối: khung xoay theo hướng ô và cắt phần thừa; lớp trong trượt ra từ Hub (rõ dần).
// Không vẽ đường liền: chỉ có hạt sáng mờ (Hồng nơ: trái tim nhỏ dựng đứng) chạy từ Hub ra,
// to nhỏ, nhanh chậm, lượn nhẹ khác nhau; thỉnh thoảng một tia điện mảnh (Hồng nơ: vệt lấp lánh) lóe dọc dải.
function Strip({
  ray,
  theme,
  color,
  reveal,
  flow,
  spark,
  index,
}: {
  ray: Ray;
  theme: ThemeName;
  color: string;
  reveal: Animated.Value;
  flow: Animated.Value;
  spark: Animated.Value;
  index: number;
}) {
  const len = Math.max(0, ray.len);
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: ray.x,
        top: ray.y - STRIP_H / 2,
        width: len,
        height: STRIP_H,
        overflow: "hidden",
        transformOrigin: "0% 50%",
        transform: [{ rotate: `${ray.angle}deg` }],
      }}
    >
      <Animated.View
        style={{
          width: len,
          height: STRIP_H,
          opacity: reveal,
          transform: [
            {
              translateX: reveal.interpolate({
                inputRange: [0, 1],
                outputRange: [-len, 0],
              }),
            },
          ],
        }}
      >
        {theme === "pink" ? (
          <Glitter len={len} color={color} at={sparkAt(spark, index)} />
        ) : (
          <Bolt
            len={len}
            color={color}
            seed={index}
            at={sparkAt(spark, index)}
          />
        )}
        {PARTICLES.map((p, k) => (
          <Particle
            key={k}
            p={p}
            len={len}
            theme={theme}
            color={color}
            upright={-ray.angle}
            phase={Animated.modulo(
              Animated.add(
                Animated.multiply(flow, p.speed),
                (p.at + index * 0.13) % 1
              ),
              1
            )}
          />
        ))}
      </Animated.View>
    </View>
  );
}

function Particle({
  p,
  len,
  theme,
  color,
  upright,
  phase,
}: {
  p: (typeof PARTICLES)[number];
  len: number;
  theme: ThemeName;
  color: string;
  upright: number;
  phase: Animated.AnimatedInterpolation<number>;
}) {
  const halo = p.size * 3.4;
  // Hình SVG tự nhận chuyển động (không bọc thêm view): mỗi hạt một nút vẽ, quầng và hạt một lệnh vẽ.
  return (
    <AnimatedSvg
      width={halo}
      height={halo}
      viewBox="0 0 24 24"
      style={{
        position: "absolute",
        left: -halo / 2,
        top: STRIP_H / 2 - halo / 2,
        opacity: phase.interpolate({
          inputRange: [0, 0.15, 0.7, 1],
          outputRange: [0, 0.9, 0.7, 0],
        }),
        transform: [
          {
            translateX: phase.interpolate({
              inputRange: [0, 1],
              outputRange: [0, len],
            }),
          },
          {
            translateY: phase.interpolate({
              inputRange: [0, 0.25, 0.5, 0.75, 1],
              outputRange: [0, p.sway, 0, -p.sway, 0],
            }),
          },
          { rotate: `${upright}deg` }, // trái tim luôn dựng đứng dù dải nghiêng
        ],
      }}
    >
      <Circle cx={12} cy={12} r={12} fill={color} opacity={0.16} />
      {theme === "pink" ? (
        <Path
          d={HEART}
          fill={color}
          opacity={0.55}
          transform="translate(12 12) scale(0.88) translate(-12 -12)"
        />
      ) : (
        <Circle cx={12} cy={12} r={12 / 3.4} fill={color} />
      )}
    </AnimatedSvg>
  );
}

// Lúc lóe riêng của từng dải: xáo thứ tự giữa các dải (i·3 mod 7) cho đỡ đều.
const sparkAt = (spark: Animated.Value, index: number) =>
  Animated.modulo(
    Animated.add(spark, ((index * 3) % ITEMS.length) / ITEMS.length),
    1
  );

// Hồng nơ thay tia điện bằng vệt lấp lánh: sao bốn cánh nhỏ lóe nối tiếp từ Hub tới ô (~0,4 s).
function Glitter({
  len,
  color,
  at,
}: {
  len: number;
  color: string;
  at: Animated.AnimatedInterpolation<number>;
}) {
  const n = Math.max(2, Math.min(3, Math.round(len / 40))); // mỗi sao một view cập nhật mỗi khung
  const win = 0.04 / n; // cả vệt lóe trong 4% vòng
  return Array.from({ length: n }, (_, k) => {
    const t = k * win;
    const s = k % 2 ? 10 : 14;
    return (
      <AnimatedSvg
        key={k}
        width={s}
        height={s}
        viewBox="0 0 24 24"
        style={{
          position: "absolute",
          left: ((k + 0.5) / n) * len - s / 2,
          top: STRIP_H / 2 - s / 2 + (k % 2 ? 4 : -3),
          opacity: at.interpolate({
            inputRange: [0, t, t + win, t + win * 6, 1],
            outputRange: [0, 0, 0.9, 0, 0],
          }),
          transform: [
            {
              scale: at.interpolate({
                inputRange: [0, t, t + win, t + win * 6, 1],
                outputRange: [0.3, 0.3, 1, 0.5, 0.3],
              }),
            },
          ],
        }}
      >
        <Path d={STAR} fill={color} />
      </AnimatedSvg>
    );
  });
}

// Tia điện: đường gãy khúc ngẫu nhiên cố định theo dải, chỉ hiện ~0,2 s (lóe, tắt, lóe lại) mỗi vòng.
function Bolt({
  len,
  color,
  seed,
  at,
}: {
  len: number;
  color: string;
  seed: number;
  at: Animated.AnimatedInterpolation<number>;
}) {
  const d = useMemo(() => {
    const rand = (n: number) => {
      const x = Math.sin(n * 12.9898 + seed * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    const steps = Math.max(2, Math.round(len / 13));
    let path = `M0 ${STRIP_H / 2}`;
    for (let k = 1; k <= steps; k++) {
      const edge = Math.min(k, steps - k) / steps; // hai đầu ít giật hơn
      const y = STRIP_H / 2 + (rand(k) - 0.5) * 14 * Math.min(1, edge * 4);
      path += ` L${((k / steps) * len).toFixed(1)} ${y.toFixed(1)}`;
    }
    return path;
  }, [len, seed]);
  return (
    <Animated.View
      style={{
        position: "absolute",
        opacity: at.interpolate({
          inputRange: [0, 0.004, 0.008, 0.012, 0.02, 1],
          outputRange: [0, 0.85, 0.15, 0.7, 0, 0],
        }),
      }}
    >
      <Svg width={len} height={STRIP_H}>
        <Path
          d={d}
          stroke={color}
          strokeWidth={4}
          strokeOpacity={0.2}
          strokeLinejoin="round"
          fill="none"
        />
        <Path
          d={d}
          stroke={color}
          strokeWidth={1.2}
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
    </Animated.View>
  );
}

const STAR =
  "M12 0C13 9 15 11 24 12 15 13 13 15 12 24 11 15 9 13 0 12 9 11 11 9 12 0z";
const HEART =
  "M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.6 4.5c2 0 3.7 1.1 5.4 3 1.7-1.9 3.4-3 5.4-3 3.6 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z";

const TILE_W = 84;
const styles = StyleSheet.create({
  tile: { position: "absolute", width: TILE_W, alignItems: "center" },
  press: { alignItems: "center", gap: 4, minHeight: 44 },
  box: {
    width: HUB_ICON,
    height: HUB_ICON,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  label: {
    fontSize: 12,
    textAlign: "center",
    fontFamily: fontFamily.bold,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 6,
  },
  soon: {
    position: "absolute",
    top: -8,
    paddingHorizontal: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  soonText: { fontSize: 9.5, fontFamily: fontFamily.regular },
  badge: {
    position: "absolute",
    top: -5,
    right: -5,
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    borderWidth: 2,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#fff", fontSize: 10.5, fontFamily: fontFamily.bold },
});
