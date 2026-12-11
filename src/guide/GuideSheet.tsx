import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  type GestureResponderEvent,
  Modal,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Pressable } from "../ui/Pressable";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { CloseButton } from "../ui/CloseButton";
import { Glyph } from "../ui/icons";
import { useReduceMotion } from "../ui/motion";
import { Text } from "../ui/Text";
import { flipFrom } from "./demoFrames";
import { GuideDemo } from "./GuideDemo";
import { GuideVideo } from "./GuideVideo";
import { ALL_TOPICS, GUIDE_SECTIONS } from "./topics";

// Nền tối theo chủ đề (`night`) phủ kín màn để mắt dồn vào khung minh họa; chữ trắng ở cả hai chủ đề.
const INK = "#FFFFFF";
const SOFT = "rgba(255, 255, 255, 0.8)";
const FAINT = "rgba(255, 255, 255, 0.42)"; // vạch trang bấm được: ≥3:1 trên nền tối

// Bảng Hướng dẫn: mục lục theo nhóm; mỗi chủ đề là các trang "khung minh họa + chú thích + thanh trang".
// Lật bằng vuốt ngang hoặc chạm nửa trái/phải khung, mũi tên, hoặc bấm vạch trang. Trang cuối "Xong" về mục lục.
// Chỉ mount khi mở (như ConfirmHost), mỗi lần mở bắt đầu lại từ mục lục.
export function GuideSheet({ onClose }: { onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const [topicId, setTopicId] = useState<string | null>(null);
  const [page, setPage] = useState(0);

  const reduce = useReduceMotion();
  const dir = useRef(1); // 1: trang mới trượt vào từ phải, -1: từ trái

  const topic = ALL_TOPICS.find((t) => t.id === topicId) ?? null;
  const show = (id: string | null, p: number, d: 1 | -1) => {
    dir.current = d;
    setTopicId(id);
    setPage(p);
  };
  const last = topic ? page === topic.pages.length - 1 : false;
  const next = () => {
    if (!topic) return;
    if (!last) show(topic.id, page + 1, 1);
    else show(null, 0, 1);
  };
  const prev = () => {
    if (topic && page > 0) show(topic.id, page - 1, -1);
  };
  const current = topic?.pages[page];

  // Mở/đóng: cả bảng rõ dần rồi mờ dần trước khi gỡ, để màn app sáng không bật lên đột ngột sau nền tối.
  const shown = useRef(new Animated.Value(0)).current;
  const closing = useRef(false);
  useEffect(() => {
    Animated.timing(shown, {
      toValue: 1,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [shown]);
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(shown, {
      toValue: 0,
      duration: 180,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => onClose());
  };
  // Nút quay lại Android: đang xem chủ đề thì về mục lục, ở mục lục thì đóng.
  const back = () => (topic ? show(null, 0, -1) : close());
  // Trang chưa có minh họa: tiêu đề vào khung, chú thích không nhắc lại.
  const bare =
    !!current && !current.demo && !current.examples && !current.video;

  // Chuyển trang: trang mới trượt vào từ phía lật (~40% bề ngang) và rõ dần; giảm chuyển động thì chỉ rõ dần.
  // useLayoutEffect: đặt về 0 trước khi vẽ, không lộ một khung trang mới rồi mới chạy hiệu ứng.
  const enter = useRef(new Animated.Value(0)).current;
  const viewKey = topic ? `${topic.id}-${page}` : "list";
  useLayoutEffect(() => {
    enter.setValue(0);
    Animated.timing(enter, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [viewKey, enter]);
  const enterStyle = {
    opacity: enter,
    transform: [
      {
        translateX: enter.interpolate({
          inputRange: [0, 1],
          outputRange: [
            reduce ? 0 : dir.current * Math.min(width, 480) * 0.4,
            0,
          ],
        }),
      },
    ],
  };

  // Khung minh họa dọc 4:5, tối đa ~55% chiều cao để chừa chỗ cho chú thích và thanh trang.
  const frameW = Math.min(width - 48, 400);
  const frameH = Math.min((frameW * 5) / 4, height * 0.55);

  // Vuốt/chạm trên khung: dùng responder (chạy cả cảm ứng lẫn chuột trên web), chú thích cuộn riêng nên không tranh cử chỉ.
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const frameHandlers = {
    onStartShouldSetResponder: () => true,
    onResponderGrant: (e: GestureResponderEvent) => {
      touchStart.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
    },
    onResponderRelease: (e: GestureResponderEvent) => {
      const from = touchStart.current;
      touchStart.current = null;
      if (!from) return;
      const { pageX, pageY } = e.nativeEvent;
      const d = flipFrom(pageX - from.x, pageY - from.y, pageX, width);
      if (d === 1) next();
      else if (d === -1) prev();
    },
  };

  return (
    <Modal
      visible
      transparent
      animationType="none"
      onRequestClose={back}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <Animated.View
        style={[
          styles.backdrop,
          { paddingTop: top, paddingBottom: bottom, opacity: shown },
        ]}
        accessibilityViewIsModal
      >
        <View style={styles.head}>
          {topic ? (
            <Pressable
              onPress={() => show(null, 0, -1)}
              accessibilityRole="button"
              accessibilityLabel="Về mục lục"
              style={styles.back}
              hitSlop={6}
            >
              <View style={styles.flip}>
                <Glyph name="chev" color={INK} size={22} />
              </View>
            </Pressable>
          ) : null}
          <Text style={styles.title} numberOfLines={1}>
            {topic ? topic.title : "Hướng dẫn"}
          </Text>
          <CloseButton onPress={close} color={INK} />
        </View>

        {topic && current ? (
          <>
            <Animated.View style={[styles.page, enterStyle]}>
              <View
                style={[styles.frame, { width: frameW, height: frameH }]}
                {...frameHandlers}
              >
                <View style={[styles.corner, styles.cornerTL]} />
                <View style={[styles.corner, styles.cornerTR]} />
                <View style={[styles.corner, styles.cornerBL]} />
                <View style={[styles.corner, styles.cornerBR]} />
                <View style={styles.frameInner} pointerEvents="none">
                  {current.demo ? (
                    <GuideDemo
                      key={`${topic.id}-${page}`}
                      demo={current.demo}
                    />
                  ) : null}
                  {current.examples ? (
                    <View style={styles.examples}>
                      {current.examples.map((e) => (
                        <View key={e.input} style={styles.exRow}>
                          <Text style={styles.exInput}>{e.input}</Text>
                          <Text style={styles.exMeaning}>{e.meaning}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                  {bare ? (
                    <Text style={styles.frameHeading}>{current.heading}</Text>
                  ) : null}
                </View>
                {current.video ? (
                  <GuideVideo
                    key={`${topic.id}-${page}`}
                    name={current.video}
                    autoPlay={!reduce}
                    ink={INK}
                    scrim="rgba(0, 0, 0, 0.55)"
                  />
                ) : null}
              </View>
              <ScrollView
                style={styles.caption}
                contentContainerStyle={styles.captionPad}
              >
                {bare ? null : (
                  <Text style={styles.heading}>{current.heading}</Text>
                )}
                <Text style={styles.text}>{current.text}</Text>
              </ScrollView>
            </Animated.View>
            <View style={styles.foot}>
              {page === 0 ? (
                <View style={styles.arrow} />
              ) : (
                <Pressable
                  onPress={prev}
                  accessibilityRole="button"
                  accessibilityLabel="Trang trước"
                  style={styles.arrow}
                >
                  <View style={styles.flip}>
                    <Glyph name="chev" color={INK} size={24} />
                  </View>
                </Pressable>
              )}
              <View style={styles.bars}>
                {topic.pages.length > 1 &&
                  topic.pages.map((_, i) => {
                    const on = i === page;
                    return (
                      <Pressable
                        key={i}
                        onPress={() => show(topic.id, i, i < page ? -1 : 1)}
                        accessibilityRole="button"
                        accessibilityLabel={`Trang ${i + 1} trên ${topic.pages.length}${on ? ", đang xem" : ""}`}
                        style={styles.bar}
                      >
                        <View
                          style={[styles.barLine, on && styles.barLineOn]}
                        />
                        {on ? <View style={styles.diamond} /> : null}
                      </Pressable>
                    );
                  })}
              </View>
              {last ? (
                <Pressable
                  onPress={next}
                  accessibilityRole="button"
                  style={styles.done}
                >
                  <Text style={styles.doneText}>Xong</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={next}
                  accessibilityRole="button"
                  accessibilityLabel="Trang sau"
                  style={styles.arrow}
                >
                  <Glyph name="chev" color={INK} size={24} />
                </Pressable>
              )}
            </View>
          </>
        ) : (
          <Animated.View style={[styles.page, enterStyle]}>
            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listPad}
            >
              {GUIDE_SECTIONS.map((s) => (
                <View key={s.title} style={styles.section}>
                  <Text style={styles.sectionTitle}>{s.title}</Text>
                  {s.topics.map((t) => (
                    <Pressable
                      key={t.id}
                      onPress={() => show(t.id, 0, 1)}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.row,
                        pressed && styles.rowPressed,
                      ]}
                    >
                      <Text style={styles.rowText}>{t.title}</Text>
                      <Text style={styles.rowCount}>
                        {t.pages.length} trang
                      </Text>
                      <Glyph name="chev" color={SOFT} size={18} />
                    </Pressable>
                  ))}
                </View>
              ))}
            </ScrollView>
          </Animated.View>
        )}
      </Animated.View>
    </Modal>
  );
}

const CORNER = 26;
const CORNER_W = 3;
const CORNER_OUT = -8; // góc nằm ngoài mép thẻ một chút, như khung ngắm

const styles = themedStyles((c: Palette) => ({
  backdrop: { flex: 1, backgroundColor: c.night },
  head: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 6,
    gap: 4,
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
  },
  back: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: -10,
  },
  flip: { transform: [{ scaleX: -1 }] },
  title: { flex: 1, fontSize: 18, fontWeight: "700", color: INK },
  page: { flex: 1, alignItems: "center" },
  frame: { marginTop: 16, userSelect: "none" }, // web: kéo chuột để lật không bôi đen chữ
  frameInner: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: c.surface,
    padding: 16,
    gap: 12,
    justifyContent: "center",
    overflow: "hidden",
  },
  frameHeading: {
    fontSize: 22,
    fontWeight: "700",
    color: c.accentDeep,
    textAlign: "center",
  },
  corner: {
    position: "absolute",
    width: CORNER,
    height: CORNER,
    borderColor: c.accent,
  },
  cornerTL: {
    top: CORNER_OUT,
    left: CORNER_OUT,
    borderTopWidth: CORNER_W,
    borderLeftWidth: CORNER_W,
  },
  cornerTR: {
    top: CORNER_OUT,
    right: CORNER_OUT,
    borderTopWidth: CORNER_W,
    borderRightWidth: CORNER_W,
  },
  cornerBL: {
    bottom: CORNER_OUT,
    left: CORNER_OUT,
    borderBottomWidth: CORNER_W,
    borderLeftWidth: CORNER_W,
  },
  cornerBR: {
    bottom: CORNER_OUT,
    right: CORNER_OUT,
    borderBottomWidth: CORNER_W,
    borderRightWidth: CORNER_W,
  },
  caption: { flex: 1, alignSelf: "stretch" },
  captionPad: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 8,
    gap: 8,
    maxWidth: 480,
    width: "100%",
    alignSelf: "center",
  },
  heading: {
    fontSize: 18,
    fontWeight: "700",
    color: INK,
    textAlign: "center",
  },
  text: { fontSize: 16, lineHeight: 24, color: SOFT, textAlign: "center" },
  examples: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.bg,
    padding: 12,
    gap: 10,
  },
  exRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  exInput: {
    minWidth: 72,
    textAlign: "center",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: c.accent,
    backgroundColor: c.surface,
    fontSize: 17,
    fontWeight: "700",
    color: c.accentDeep,
  },
  exMeaning: { flex: 1, fontSize: 15, color: c.muted },
  foot: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 8,
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
  },
  arrow: {
    width: 52,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  bars: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
  },
  // ≥44px mỗi vạch: 4 trang vẫn vừa màn 320px giữa hai mũi tên 52px.
  bar: {
    flex: 1,
    minWidth: 44,
    maxWidth: 48,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  barLine: {
    alignSelf: "stretch",
    height: 2,
    marginHorizontal: 2,
    backgroundColor: FAINT,
  },
  barLineOn: { backgroundColor: c.accent },
  diamond: {
    position: "absolute",
    width: 12,
    height: 12,
    backgroundColor: c.accent,
    borderWidth: 2,
    borderColor: INK,
    transform: [{ rotate: "45deg" }],
  },
  done: {
    minWidth: 64,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: c.accentDeep,
  },
  doneText: { fontSize: 15, fontWeight: "700", color: c.onAccent },
  list: { alignSelf: "stretch" },
  listPad: {
    padding: 16,
    gap: 16,
    maxWidth: 480,
    width: "100%",
    alignSelf: "center",
  },
  section: { gap: 6 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: SOFT,
    paddingHorizontal: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: FAINT,
    gap: 8,
  },
  rowPressed: { backgroundColor: "rgba(255, 255, 255, 0.1)" },
  rowText: { flex: 1, fontSize: 16, color: INK },
  rowCount: { fontSize: 13, color: SOFT },
}));
