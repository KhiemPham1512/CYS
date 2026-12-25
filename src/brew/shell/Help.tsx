import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Animated,
  Easing,
  Image,
  ScrollView,
  useWindowDimensions,
  View,
  type ImageSourcePropType,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { themedStyles } from "../../theme/themedStyles";
import type { Palette } from "../../theme/themes";
import { useTheme } from "../../theme/ThemeContext";
import { Glyph } from "../../ui/icons";
import { useReduceMotion } from "../../ui/motion";
import { Pressable } from "../../ui/Pressable";
import { Text } from "../../ui/Text";
import { Star } from "./ui";

const INK = "#FFFFFF";
const SOFT = "rgba(255, 255, 255, 0.8)";
const FAINT = "rgba(255, 255, 255, 0.42)";

type Page = { title: string; caption: string; art: (w: number) => ReactNode };

const shot = (source: ImageSourcePropType) => (w: number) => (
  <Image
    source={source}
    style={{ width: w, height: w * 1.25 }}
    resizeMode="cover"
    accessible={false}
  />
);

const PAGES: Page[] = [
  {
    title: "Mục tiêu",
    caption:
      "Một ca là vài phút đứng quầy một mình. Pha đúng Công thức rồi giao đúng khách. Giao càng sớm càng nhiều điểm.",
    art: shot(require("../../../assets/brew/help/khach.webp")),
  },
  {
    title: "Nhận đơn",
    caption:
      "Khách có dấu chấm than đang chờ gọi món, chạm vào khách để in tem. Sau đó chạm chồng ly sáng lên ở bàn đá để lấy ly và dán tem. Lấy sai size bị trừ điểm.",
    art: shot(require("../../../assets/brew/help/don.webp")),
  },
  {
    title: "Đi quanh quầy",
    caption:
      "Vuốt ngang để sang tủ lạnh hoặc tủ trà. Ở bàn đá, vuốt lên để quay ra bàn trân châu, vuốt xuống để quay lại.",
    art: shot(require("../../../assets/brew/help/khu.webp")),
  },
  {
    title: "Topping",
    caption:
      "Nhấn lần đầu để mở nắp, từ lần sau mỗi lần nhấn là một vá. Nút ½ thêm nửa vá. Quên tên món thì nhấn giữ để xem.",
    art: shot(require("../../../assets/brew/help/topping.webp")),
  },
  {
    title: "Trà",
    caption:
      "Nhấn thùng trà để cầm ca. Giữ ngón trên thùng để múc, đủ thì kéo thẳng ca vào ly; buông tay khi còn trên thùng là trà đổ lại. Nếu Công thức ghi theo vạch ly thì màn rót mở ra: kéo ca lại gần ly, tới vạch thì buông.",
    art: shot(require("../../../assets/brew/help/tra.webp")),
  },
  {
    title: "Đong sốt, sữa",
    caption:
      "Chạm chai rồi chọn cúp 50, 100 hoặc 500 cc. Kéo chai lại gần cúp và giữ để rót, xong thì kéo chai vào dấu X. Cúp đã đong nằm ở góc trên, kéo vào ly để đổ.",
    art: shot(require("../../../assets/brew/help/sot.webp")),
  },
  {
    title: "Đá và kem",
    caption:
      "Nhấn giữ thùng đá thì đá dâng lên trong ly, buông tay là dừng. Kem vani và khoai môn: quẹt trên mặt hộp rồi kéo vào ly. Kem cheese: kéo bình lại gần ly và giữ để rót.",
    art: shot(require("../../../assets/brew/help/kem.webp")),
  },
  {
    title: "Khuấy, đậy nắp, giao",
    caption:
      "Tới bước khuấy, lắc hoặc dầm thì bấm bong bóng cạnh ly. Nắp, tấm lót, hộp riêng nằm trong nút Dụng cụ, máy ép đứng cạnh tủ trà. Xong ly thì chạm khách để giao.",
    art: shot(require("../../../assets/brew/help/giao.webp")),
  },
  {
    title: "Theo độ khó",
    caption:
      "Dễ: thẻ công thức luôn hiện, vạch đích có ghi số. Vừa: có vạch đích, xem thẻ bị trừ ít điểm. Khó: chỉ có vạch chia, phải tự đóng cửa tủ và nắp khay, xem thẻ bị trừ nhiều điểm.",
    art: () => <Levels />,
  },
  {
    title: "Chấm điểm",
    caption:
      "Sai thứ tự, sai nguyên liệu hay lệch lượng nhiều bị trừ điểm, vẫn làm tiếp được. Đổ bỏ để làm lại ly (trừ nhẹ). Khách chờ quá lâu sẽ bỏ đi. Khách đặc biệt boa gấp đôi. Hết ca được tối đa 3 sao.",
    art: (w) => <Stars size={w * 0.22} />,
  },
];

function Levels() {
  const { palette } = useTheme();
  return (
    <View style={{ gap: 10, alignItems: "center" }}>
      {["Dễ", "Vừa", "Khó"].map((l, i) => (
        <Text
          key={l}
          style={{
            fontSize: 28 + i * 6,
            fontWeight: "700",
            color: i === 2 ? palette.accentDeep : palette.ink,
          }}
        >
          {l}
        </Text>
      ))}
    </View>
  );
}

function Stars({ size }: { size: number }) {
  const { palette } = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {[0, 1, 2].map((i) => (
        <Star
          key={i}
          on
          size={size}
          color={palette.accent}
          off={palette.line}
        />
      ))}
    </View>
  );
}

export function Help({ onClose }: { onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const { palette } = useTheme();
  const reduce = useReduceMotion();
  const [page, setPage] = useState(0);
  const dir = useRef(1);
  const slide = useRef(new Animated.Value(1)).current;
  const last = page === PAGES.length - 1;
  const p = PAGES[page];
  const frameW = Math.min(width - 48, 420, (height - top - bottom - 260) * 0.8);

  useEffect(() => {
    slide.setValue(reduce ? 1 : 0);
    if (reduce) return;
    Animated.timing(slide, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [page, reduce, slide]);

  const go = (to: number) => {
    if (to < 0 || to >= PAGES.length || to === page) return;
    dir.current = to > page ? 1 : -1;
    setPage(to);
  };

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: palette.night,
          paddingTop: top,
          paddingBottom: bottom + 12,
        },
      ]}
    >
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">
          {p.title}
        </Text>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Đóng hướng dẫn"
          hitSlop={6}
          style={styles.iconBtn}
        >
          <Glyph name="close" color={INK} size={24} />
        </Pressable>
      </View>

      <Animated.View
        style={[
          styles.center,
          {
            opacity: slide,
            transform: [
              {
                translateX: slide.interpolate({
                  inputRange: [0, 1],
                  outputRange: [dir.current * frameW * 0.4, 0],
                }),
              },
            ],
          },
        ]}
      >
        <View style={[styles.frame, { width: frameW, height: frameW * 1.25 }]}>
          {p.art(frameW)}
          {(["tl", "tr", "bl", "br"] as const).map((k) => (
            <View
              key={k}
              style={[
                styles.corner,
                styles[k],
                { borderColor: palette.accent },
              ]}
            />
          ))}
          <View style={styles.halves}>
            <Pressable
              style={styles.half}
              onPress={() => go(page - 1)}
              accessibilityLabel="Trang trước"
              disabled={page === 0}
            />
            <Pressable
              style={styles.half}
              onPress={() => go(page + 1)}
              accessibilityLabel="Trang sau"
              disabled={last}
            />
          </View>
        </View>
        <ScrollView
          style={{ width: frameW + 16 }}
          contentContainerStyle={styles.capBox}
        >
          <Text style={styles.caption}>{p.caption}</Text>
        </ScrollView>
      </Animated.View>

      <View style={styles.bar}>
        <Pressable
          onPress={() => go(page - 1)}
          disabled={page === 0}
          accessibilityRole="button"
          accessibilityLabel="Trang trước"
          style={[styles.iconBtn, page === 0 && styles.hidden]}
        >
          <View style={{ transform: [{ rotate: "180deg" }] }}>
            <Glyph name="chev" color={INK} size={24} />
          </View>
        </Pressable>
        <View style={styles.ticks}>
          {PAGES.map((x, i) => (
            <Pressable
              key={x.title}
              onPress={() => go(i)}
              accessibilityRole="button"
              accessibilityLabel={`Trang ${i + 1}: ${x.title}`}
              accessibilityState={{ selected: i === page }}
              style={styles.tickHit}
            >
              {i === page ? (
                <View
                  style={[styles.diamond, { backgroundColor: palette.accent }]}
                />
              ) : (
                <View style={styles.tick} />
              )}
            </Pressable>
          ))}
        </View>
        {last ? (
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            style={[styles.done, { backgroundColor: palette.accentDeep }]}
          >
            <Text style={styles.doneText}>Xong</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => go(page + 1)}
            accessibilityRole="button"
            accessibilityLabel="Trang sau"
            style={styles.iconBtn}
          >
            <Glyph name="chev" color={INK} size={24} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const CORNER = 22;
const styles = themedStyles((c: Palette) => ({
  root: { flex: 1 },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: 20,
    paddingRight: 8,
    minHeight: 56,
  },
  title: { fontSize: 22, fontWeight: "700", color: INK },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
  },
  hidden: { opacity: 0 },
  center: { flex: 1, alignItems: "center", gap: 14 },
  frame: {
    backgroundColor: c.surface,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  corner: { position: "absolute", width: CORNER, height: CORNER },
  tl: { top: 8, left: 8, borderTopWidth: 3, borderLeftWidth: 3 },
  tr: { top: 8, right: 8, borderTopWidth: 3, borderRightWidth: 3 },
  bl: { bottom: 8, left: 8, borderBottomWidth: 3, borderLeftWidth: 3 },
  br: { bottom: 8, right: 8, borderBottomWidth: 3, borderRightWidth: 3 },
  halves: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
  },
  half: { flex: 1 },
  capBox: { paddingHorizontal: 8 },
  caption: { fontSize: 16, lineHeight: 24, color: SOFT, textAlign: "center" },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    minHeight: 56,
  },
  ticks: { flex: 1, flexDirection: "row", justifyContent: "center" },
  tickHit: {
    flex: 1,
    maxWidth: 36,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  tick: { width: "60%", height: 3, borderRadius: 1.5, backgroundColor: FAINT },
  diamond: { width: 12, height: 12, transform: [{ rotate: "45deg" }] },
  done: {
    minHeight: 44,
    minWidth: 72,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  doneText: { fontSize: 16, fontWeight: "600", color: c.onAccent },
}));
