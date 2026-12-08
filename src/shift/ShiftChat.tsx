import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Tables } from "../lib/database.types";
import { localDate, localTime } from "../stock/ledger";
import { formatStockQty } from "../stock/qty";
import { useTheme } from "../theme/ThemeContext";
import { themedStyles } from "../theme/themedStyles";
import type { Palette } from "../theme/themes";
import { confirmAction } from "../ui/confirm";
import { Glyph } from "../ui/icons";
import { Loading } from "../ui/Loading";
import { Text } from "../ui/Text";
import { TextInput } from "../ui/TextInput";
import { MAX_MESSAGE, type ShiftPerson } from "./api";
import {
  chatRows,
  dayLabel,
  groupByDay,
  startsRun,
  systemText,
  type ChatRow,
  type ShiftEvent,
} from "./timeline";
import { SHIFT_DAYS, useShift } from "./useShift";

type Props = {
  branchId: string;
  userId: string;
  isAdmin: boolean;
  online: boolean;
  items: Map<string, Tables<"items">>;
};

// Nút Bàn giao ca trên đầu màn Ghi dùng: số việc chưa đọc, bấm mở khung trò chuyện của cả quán.
export function ShiftButton({
  branchId,
  userId,
  isAdmin,
  online,
  items,
}: Props) {
  const { palette } = useTheme();
  const [open, setOpen] = useState(false);
  const shift = useShift(branchId, userId, open);
  const { unread } = shift;
  return (
    <>
      <Pressable
        style={styles.openBtn}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={
          unread > 0 ? `Bàn giao ca, ${unread} việc chưa đọc` : "Bàn giao ca"
        }
      >
        <Glyph name="chat" color={palette.accentDeep} size={24} />
        {unread > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{unread > 99 ? "99+" : unread}</Text>
          </View>
        )}
      </Pressable>
      <Modal
        visible={open}
        animationType="slide"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <ShiftChat
          shift={shift}
          me={userId}
          isAdmin={isAdmin}
          online={online}
          items={items}
          onClose={() => setOpen(false)}
        />
      </Modal>
    </>
  );
}

function ShiftChat({
  shift,
  me,
  isAdmin,
  online,
  items,
  onClose,
}: {
  shift: ReturnType<typeof useShift>;
  me: string;
  isAdmin: boolean;
  online: boolean;
  items: Map<string, Tables<"items">>;
  onClose: () => void;
}) {
  const { top, bottom } = useSafeAreaInsets();
  const { events, people, seenAtOpen, loading, error } = shift;
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Tự cuộn xuống việc mới chỉ khi đang ở cuối; đang đọc tin cũ thì không kéo đi.
  // shortcut: ScrollView không ảo hóa, đủ cho vài ngày; tải nhiều ngày thì đổi sang FlatList.
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const atBottom = useRef(true);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    atBottom.current =
      contentSize.height - contentOffset.y - layoutMeasurement.height < 80;
  };

  const days = useMemo(
    () =>
      groupByDay(events).map((g) => ({ day: g.day, rows: chatRows(g.events) })),
    [events]
  );
  const today = localDate(new Date().toISOString());
  // Vạch "Chưa đọc": trước việc đầu tiên của người khác/Hệ thống sau lần xem trước.
  const firstUnread = useMemo(() => {
    if (!seenAtOpen) return null;
    const seen = Date.parse(seenAtOpen);
    return (
      days
        .flatMap((d) => d.rows)
        .find(
          (r) =>
            Date.parse(r.at) > seen && (r.kind === "system" || r.userId !== me)
        )?.id ?? null
    );
  }, [days, seenAtOpen, me]);

  useEffect(() => setNotice(null), [events]);

  const body = text.trim();
  const canSend = online && !sending && body.length > 0;
  async function send() {
    if (!canSend) return;
    setSending(true);
    try {
      const { error: err } = await shift.send(body);
      if (err) return setNotice(err); // giữ chữ trong ô để gửi lại
      setText("");
      atBottom.current = true;
    } catch {
      setNotice("Không gửi được. Kiểm tra mạng.");
    } finally {
      setSending(false);
    }
  }

  async function older() {
    atBottom.current = false; // phần cũ hiện ở trên, giữ chỗ đang xem
    const ok = await shift.loadOlder();
    if (!ok) setNotice("Không tải được tin cũ. Kiểm tra mạng.");
  }

  function askDelete(e: ShiftEvent) {
    confirmAction({
      title: "Xóa tin nhắn này?",
      message: "Cả quán sẽ không thấy tin này nữa.",
      confirmText: "Xóa",
      destructive: true,
      onConfirm: () =>
        void shift.remove(e.id).then(
          (r) => r.error && setNotice(r.error),
          () => setNotice("Không xóa được. Kiểm tra mạng.")
        ),
    });
  }

  const itemName = (id: string) => items.get(id)?.name ?? "Món đã xóa";

  return (
    <View style={[styles.root, { paddingTop: top }]}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Bàn giao ca</Text>
          <Text style={styles.sub}>Ghi dùng và lời nhắn của cả quán</Text>
        </View>
        <Pressable
          style={styles.closeBtn}
          onPress={onClose}
          accessibilityRole="button"
        >
          <Text style={styles.closeText}>Đóng</Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <ScrollView
          ref={scroll}
          style={styles.flex}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          onScroll={onScroll}
          scrollEventThrottle={100}
          onContentSizeChange={() =>
            atBottom.current && scroll.current?.scrollToEnd({ animated: false })
          }
        >
          {loading ? (
            <Loading />
          ) : error && events.length === 0 ? (
            <View style={styles.state}>
              <Text style={styles.stateText}>
                Không tải được Bàn giao ca. Kiểm tra mạng.
              </Text>
              <Pressable
                style={styles.secondary}
                onPress={() => void shift.reload()}
                accessibilityRole="button"
              >
                <Text style={styles.secondaryText}>Thử lại</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Pressable
                style={styles.olderBtn}
                disabled={shift.loadingOlder}
                onPress={() => void older()}
                accessibilityRole="button"
              >
                <Text style={styles.olderText}>
                  {shift.loadingOlder
                    ? "Đang tải…"
                    : `Xem ${SHIFT_DAYS} ngày trước đó`}
                </Text>
              </Pressable>
              {events.length === 0 && (
                <Text style={styles.stateText}>
                  {shift.olderDays === 0
                    ? `Chưa có gì trong ${SHIFT_DAYS} ngày gần nhất. Lời nhắn cho ca sau và các lần Ghi dùng sẽ hiện ở đây.`
                    : "Không có gì trong những ngày này."}
                </Text>
              )}
              {days.map((g) => (
                <View key={g.day} style={styles.day}>
                  <Divider label={dayLabel(g.day, today)} />
                  {g.rows.map((r, i) => (
                    <View key={r.id}>
                      {r.id === firstUnread && (
                        <Divider label="Chưa đọc" fresh />
                      )}
                      {r.kind === "system" ? (
                        <Text style={styles.system}>
                          {localTime(r.at)} · {systemText(r.itemIds, itemName)}
                        </Text>
                      ) : (
                        <EventRow
                          e={r}
                          head={startsRun(g.rows[i - 1], r)}
                          mine={r.userId === me}
                          person={people.get(r.userId)}
                          items={items}
                          onDelete={
                            isAdmin && r.kind === "message"
                              ? () => askDelete(r)
                              : undefined
                          }
                        />
                      )}
                    </View>
                  ))}
                </View>
              ))}
            </>
          )}
        </ScrollView>

        <View style={[styles.composer, { paddingBottom: 10 + bottom }]}>
          {(notice || !online) && (
            <Text style={styles.error}>
              {notice ?? "Mất mạng, chưa gửi được."}
            </Text>
          )}
          <View style={styles.composerRow}>
            <TextInput
              style={styles.input}
              multiline
              maxLength={MAX_MESSAGE}
              placeholder="Nhắn cho ca sau…"
              value={text}
              onChangeText={setText}
              accessibilityLabel="Lời nhắn bàn giao"
            />
            <Pressable
              style={[styles.sendBtn, !canSend && styles.disabled]}
              disabled={!canSend}
              onPress={() => void send()}
              accessibilityRole="button"
            >
              <Text style={styles.sendText}>
                {sending ? "Đang gửi" : "Gửi"}
              </Text>
            </Pressable>
          </View>
          {text.length > MAX_MESSAGE - 100 && (
            <Text style={styles.counter}>
              {text.length}/{MAX_MESSAGE}
            </Text>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function Divider({ label, fresh }: { label: string; fresh?: boolean }) {
  return (
    <View style={styles.divider}>
      <View style={[styles.rule, fresh && styles.ruleNew]} />
      <Text style={fresh ? styles.newText : styles.dividerText}>{label}</Text>
      <View style={[styles.rule, fresh && styles.ruleNew]} />
    </View>
  );
}

function EventRow({
  e,
  head,
  mine,
  person,
  items,
  onDelete,
}: {
  e: Exclude<ChatRow, { kind: "system" }>;
  head: boolean;
  mine: boolean;
  person?: ShiftPerson;
  items: Map<string, Tables<"items">>;
  onDelete?: () => void;
}) {
  const name = person?.name ?? "Người dùng";
  return (
    <View style={[styles.row, mine && styles.rowMine, head && styles.rowHead]}>
      {!mine &&
        (head ? <Avatar person={person} /> : <View style={styles.avatarGap} />)}
      <View style={[styles.col, mine && styles.colMine]}>
        {head && (
          <Text style={styles.meta} numberOfLines={1}>
            {mine ? localTime(e.at) : `${name} · ${localTime(e.at)}`}
          </Text>
        )}
        {e.kind === "message" ? (
          <Pressable
            onPress={onDelete}
            onLongPress={onDelete}
            disabled={!onDelete}
            accessibilityHint={onDelete ? "Chạm để xóa tin" : undefined}
            style={[
              styles.bubble,
              mine ? styles.bubbleMine : styles.bubbleOther,
              head && (mine ? styles.tailMine : styles.tailOther),
            ]}
          >
            <Text style={mine ? styles.bodyMine : styles.body}>{e.body}</Text>
          </Pressable>
        ) : (
          // Thẻ Ghi dùng: tên món trái, số lượng đậm phải, đọc lướt theo cột.
          <View
            style={[
              styles.uses,
              head && (mine ? styles.tailMine : styles.tailOther),
            ]}
          >
            <Text style={styles.usesLabel}>Ghi dùng</Text>
            {e.lines.map((l, i) => (
              <View
                key={l.itemId}
                style={[styles.useLine, i > 0 && styles.useLineRule]}
              >
                <Text style={styles.useName}>
                  {items.get(l.itemId)?.name ?? "Món đã xóa"}
                </Text>
                <Text style={styles.useQty}>
                  {formatStockQty(items.get(l.itemId), l.qty)}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

function Avatar({ person }: { person?: ShiftPerson }) {
  return person?.avatar ? (
    <Image source={{ uri: person.avatar }} style={styles.avatar} />
  ) : (
    <View style={[styles.avatar, styles.avatarEmpty]}>
      <Text style={styles.avatarText}>{person?.initials ?? "?"}</Text>
    </View>
  );
}

const styles = themedStyles((c: Palette) => ({
  openBtn: {
    width: 48,
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: -6,
    right: -6,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: c.red,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
  root: { flex: 1, backgroundColor: c.bg },
  flex: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
    backgroundColor: c.surface,
  },
  headerText: { flex: 1 },
  title: { fontSize: 18, fontWeight: "700", color: c.ink },
  sub: { fontSize: 13, color: c.muted },
  closeBtn: {
    minWidth: 64,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  closeText: { fontSize: 16, fontWeight: "600", color: c.accentDeep },
  // Web rộng: giữ cột đọc ~720px như khung chat, không kéo dòng hết màn.
  list: {
    padding: 12,
    paddingBottom: 16,
    gap: 4,
    flexGrow: 1,
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
  },
  state: { alignItems: "center", gap: 12, paddingTop: 32 },
  stateText: {
    fontSize: 14,
    color: c.muted,
    textAlign: "center",
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  olderBtn: {
    alignSelf: "center",
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: "center",
  },
  olderText: { fontSize: 14, fontWeight: "600", color: c.accentDeep },
  day: { gap: 4 },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginVertical: 10,
  },
  rule: { flex: 1, height: 1, backgroundColor: c.line },
  ruleNew: { backgroundColor: c.accent },
  dividerText: { fontSize: 12, fontWeight: "600", color: c.muted },
  newText: { fontSize: 12, fontWeight: "700", color: c.accentDeep },
  system: {
    fontSize: 13,
    color: c.muted,
    textAlign: "center",
    marginVertical: 6,
    paddingHorizontal: 24,
  },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  rowMine: { justifyContent: "flex-end" },
  rowHead: { marginTop: 8 },
  col: { flexShrink: 1, maxWidth: "80%", alignItems: "flex-start", gap: 2 },
  colMine: { alignItems: "flex-end" },
  meta: { fontSize: 12, fontWeight: "600", color: c.muted, marginBottom: 2 },
  avatar: { width: 32, height: 32, borderRadius: 16, marginTop: 18 }, // ngang thẻ đầu, ngay dưới tên
  avatarGap: { width: 32 },
  avatarEmpty: {
    backgroundColor: c.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: c.onAccent, fontSize: 12, fontWeight: "700" },
  bubble: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 },
  bubbleOther: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
  },
  bubbleMine: { backgroundColor: c.accentDeep },
  tailOther: { borderTopLeftRadius: 4 },
  tailMine: { borderTopRightRadius: 4 },
  body: { fontSize: 16, color: c.ink, lineHeight: 22 },
  bodyMine: { fontSize: 16, color: c.onAccent, lineHeight: 22 },
  uses: {
    minWidth: 240,
    maxWidth: "100%",
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 4,
  },
  usesLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: c.accentDeep,
    marginBottom: 2,
  },
  useLine: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 12,
    paddingVertical: 6,
  },
  useLineRule: { borderTopWidth: 1, borderTopColor: c.line },
  useName: { flex: 1, fontSize: 15, color: c.ink },
  useQty: { fontSize: 15, fontWeight: "700", color: c.ink },
  composer: {
    paddingHorizontal: 12,
    paddingTop: 10,
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: c.line,
    backgroundColor: c.surface,
  },
  composerRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    width: "100%",
    maxWidth: 696,
    alignSelf: "center",
  },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: c.ink,
    backgroundColor: c.bg,
  },
  sendBtn: {
    minHeight: 48,
    minWidth: 72,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: c.accentDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  sendText: { color: c.onAccent, fontSize: 16, fontWeight: "600" },
  disabled: { opacity: 0.5 },
  counter: { fontSize: 12, color: c.muted, textAlign: "right" },
  error: { fontSize: 14, color: c.red, textAlign: "center" },
  secondary: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: c.accentDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: { fontSize: 15, fontWeight: "600", color: c.accentDeep },
}));
