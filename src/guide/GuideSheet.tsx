import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  type GestureResponderEvent,
  Modal,
  ScrollView,
  View,
} from "react-native";
import { Pressable } from "../ui/Pressable";
import { themedStyles } from "../theme/themedStyles";
import { useTheme } from "../theme/ThemeContext";
import type { Palette } from "../theme/themes";
import { CloseButton } from "../ui/CloseButton";
import { Glyph } from "../ui/icons";
import { useReduceMotion } from "../ui/motion";
import { SCRIM } from "../ui/overlay";
import { Text } from "../ui/Text";
import { GuideDemo } from "./GuideDemo";
import { ALL_TOPICS, GUIDE_SECTIONS } from "./topics";

// Bảng Hướng dẫn kiểu game: mục lục theo nhóm, mỗi chủ đề lật từng trang ‹ ›, trang cuối "Xong" về mục lục.
// Chỉ mount khi mở (như ConfirmHost), mỗi lần mở bắt đầu lại từ mục lục.
export function GuideSheet({ onClose }: { onClose: () => void }) {
  const { palette } = useTheme();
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

  // Chuyển cảnh: mỗi lần đổi trang/mục lục, nội dung trượt nhẹ theo hướng lật và rõ dần (DESIGN.md 180–220ms).
  const enter = useRef(new Animated.Value(0)).current;
  const viewKey = topic ? `${topic.id}-${page}` : "list";
  useEffect(() => {
    enter.setValue(0);
    Animated.timing(enter, {
      toValue: 1,
      duration: 200,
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
          outputRange: [reduce ? 0 : dir.current * 32, 0],
        }),
      },
    ],
  };
  const appear = useRef(new Animated.Value(reduce ? 1 : 0.94)).current;
  useEffect(() => {
    Animated.timing(appear, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.back(1.4)),
      useNativeDriver: true,
    }).start();
  }, [appear]);

  // Vuốt ngang trên nội dung để lật trang. Đọc chạm thô (không qua responder) để không tranh cử chỉ với ScrollView.
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const swipeHandlers = {
    onTouchStart: (e: GestureResponderEvent) => {
      touchStart.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
    },
    onTouchEnd: (e: GestureResponderEvent) => {
      const from = touchStart.current;
      touchStart.current = null;
      if (!from) return;
      const dx = e.nativeEvent.pageX - from.x;
      const dy = e.nativeEvent.pageY - from.y;
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 2) return;
      if (dx < 0) next();
      else prev();
    },
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Animated.View
          style={[styles.card, { transform: [{ scale: appear }] }]}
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
                  <Glyph name="chev" color={palette.accentDeep} size={22} />
                </View>
              </Pressable>
            ) : null}
            <Text style={styles.title} numberOfLines={1}>
              {topic ? topic.title : "Hướng dẫn"}
            </Text>
            <CloseButton onPress={onClose} />
          </View>

          {topic && current ? (
            <>
              <Animated.View
                style={[styles.pane, enterStyle]}
                {...swipeHandlers}
              >
                <ScrollView
                  style={styles.body}
                  contentContainerStyle={styles.bodyPad}
                >
                  <Text style={styles.heading}>{current.heading}</Text>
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
                      <Glyph name="chev" color={palette.accentDeep} size={24} />
                    </View>
                  </Pressable>
                )}
                <View
                  style={styles.dots}
                  accessibilityLabel={`Trang ${page + 1} trên ${topic.pages.length}`}
                >
                  {topic.pages.map((_, i) => (
                    <View
                      key={i}
                      style={[styles.dot, i === page && styles.dotOn]}
                    />
                  ))}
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
                    <Glyph name="chev" color={palette.accentDeep} size={24} />
                  </Pressable>
                )}
              </View>
            </>
          ) : (
            <Animated.View style={[styles.pane, enterStyle]}>
              <ScrollView
                style={styles.body}
                contentContainerStyle={styles.list}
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
                        <Glyph name="chev" color={palette.muted} size={18} />
                      </Pressable>
                    ))}
                  </View>
                ))}
              </ScrollView>
            </Animated.View>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = themedStyles((c: Palette) => ({
  backdrop: {
    flex: 1,
    backgroundColor: SCRIM,
    justifyContent: "center",
    padding: 20,
  },
  card: {
    backgroundColor: c.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: c.line,
    maxWidth: 440,
    width: "100%",
    maxHeight: "80%",
    alignSelf: "center",
    overflow: "hidden",
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 6,
    backgroundColor: c.accentSoft,
    gap: 4,
  },
  back: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: -10,
  },
  flip: { transform: [{ scaleX: -1 }] },
  title: { flex: 1, fontSize: 18, fontWeight: "700", color: c.accentDeep },
  pane: { flexShrink: 1 },
  body: { flexGrow: 0 },
  bodyPad: { padding: 20, gap: 14 },
  heading: { fontSize: 18, fontWeight: "700", color: c.ink },
  text: { fontSize: 16, lineHeight: 24, color: c.ink },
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
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: c.line,
  },
  arrow: {
    width: 64,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  dots: { flexDirection: "row", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: c.line },
  dotOn: { width: 20, backgroundColor: c.accent },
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
  list: { padding: 16, gap: 16 },
  section: { gap: 6 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: c.muted,
    paddingHorizontal: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: c.line,
    gap: 8,
  },
  rowPressed: { backgroundColor: c.accentSoft },
  rowText: { flex: 1, fontSize: 16, color: c.ink },
  rowCount: { fontSize: 13, color: c.muted },
}));
