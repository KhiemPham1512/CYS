import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { debounce } from "../lib/debounce";
import {
  deleteShiftMessage,
  loadLastSeen,
  loadShiftEvents,
  loadShiftPeople,
  saveLastSeen,
  sendShiftMessage,
  subscribeShift,
  type ShiftPerson,
} from "./api";
import { countUnread, windowStart, type ShiftEvent } from "./timeline";

export const SHIFT_DAYS = 3; // mặc định xem 3 ngày gần nhất (GLOSSARY: Bàn giao ca)

const nowIso = () => new Date().toISOString();

// Dữ liệu Bàn giao ca của một Chi nhánh: 3 ngày gần nhất (nghe realtime) + phần cũ hơn tải thêm khi bấm,
// số chưa đọc so với mốc "đã xem" trên máy.
export function useShift(branchId: string, userId: string, open: boolean) {
  const [since, setSince] = useState(() => windowStart(nowIso(), SHIFT_DAYS));
  const [recent, setRecent] = useState<ShiftEvent[]>([]);
  const [older, setOlder] = useState<ShiftEvent[]>([]);
  const [olderDays, setOlderDays] = useState(0);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [people, setPeople] = useState<Map<string, ShiftPerson>>(new Map());
  const [lastSeen, setLastSeen] = useState<string | null | undefined>();
  const lastSeenRef = useRef(lastSeen);
  lastSeenRef.current = lastSeen;
  // Mốc đã xem lúc vừa mở khung: vẽ vạch "Chưa đọc" trước việc đầu tiên sau mốc này.
  const [seenAtOpen, setSeenAtOpen] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // Chỉ nhận kết quả của lần tải mới nhất (realtime có thể gọi dồn).
  const request = useRef(0);
  const reloadRef = useRef<() => Promise<void>>(async () => {});
  const reload = useCallback(async () => {
    const req = ++request.current;
    try {
      const evs = await loadShiftEvents(branchId, since);
      if (req !== request.current) return;
      setRecent(evs);
      setError(false);
    } catch {
      if (req === request.current) setError(true);
    } finally {
      if (req === request.current) setLoading(false);
    }
  }, [branchId, since]);
  reloadRef.current = reload;

  useEffect(() => {
    void reload();
    const later = debounce(() => void reload());
    const unsub = subscribeShift(branchId, later);
    return () => {
      later.cancel();
      unsub();
    };
  }, [branchId, reload]);

  useEffect(() => {
    setLastSeen(undefined);
    void loadLastSeen(userId, branchId).then(setLastSeen);
  }, [userId, branchId]);

  const loadPeople = useCallback(() => {
    // Tên/ảnh chỉ để hiển thị; lỗi thì hiện "Người dùng", không chặn khung.
    loadShiftPeople(branchId).then(setPeople, () => {});
  }, [branchId]);
  useEffect(loadPeople, [loadPeople]);

  // Mở khung: tính lại mốc 3 ngày (qua đêm thì dịch), bỏ phần cũ đã tải, tải lại (tin bị Quản trị xóa
  // không tới qua realtime) và tên/ảnh mới.
  // Chỉ chạy khi vừa mở (không theo `reload`), để qua nửa đêm đổi mốc không ghi đè vạch "Chưa đọc".
  // Mốc đổi thì effect realtime ở trên tải lại bằng mốc mới; lần tải theo mốc cũ bị bỏ nhờ `request`.
  useEffect(() => {
    if (!open) return;
    setSeenAtOpen(lastSeenRef.current ?? null);
    setSince(windowStart(nowIso(), SHIFT_DAYS));
    setOlder([]);
    setOlderDays(0);
    void reloadRef.current();
    loadPeople();
  }, [open, loadPeople]);

  // Đang mở khung thì mọi việc đã hiện coi như đã xem. Lấy mốc muộn nhất giữa giờ máy và việc mới nhất
  // để giờ máy lệch máy chủ không làm tin vừa xem thành chưa đọc.
  useEffect(() => {
    if (!open) return;
    const latest = recent[recent.length - 1]?.at;
    const now = nowIso();
    const at = latest && Date.parse(latest) > Date.parse(now) ? latest : now;
    setLastSeen(at);
    void saveLastSeen(userId, branchId, at);
  }, [open, recent, userId, branchId]);

  // Tải thêm 3 ngày trước phần đang có. Mốc là 00:00 giờ VN để không cắt đôi cặp Ghi dùng/Hủy trong một ngày.
  const loadOlder = useCallback(async () => {
    if (loadingOlder) return;
    setLoadingOlder(true);
    const now = nowIso();
    const until = windowStart(now, SHIFT_DAYS + olderDays);
    const from = windowStart(now, SHIFT_DAYS + olderDays + SHIFT_DAYS);
    try {
      const evs = await loadShiftEvents(branchId, from, until);
      setOlder((prev) => [...evs, ...prev]);
      setOlderDays((d) => d + SHIFT_DAYS);
      return true;
    } catch {
      return false;
    } finally {
      setLoadingOlder(false);
    }
  }, [branchId, loadingOlder, olderDays]);

  const send = useCallback(
    async (text: string) => {
      const result = await sendShiftMessage(branchId, text);
      if (!result.error) void reload();
      return result;
    },
    [branchId, reload]
  );

  const remove = useCallback(
    async (id: string) => {
      const result = await deleteShiftMessage(id);
      if (!result.error) {
        setOlder((prev) => prev.filter((e) => e.id !== id));
        void reload();
      }
      return result;
    },
    [reload]
  );

  const events = useMemo(() => {
    const have = new Set(recent.map((e) => e.id));
    return [...older.filter((e) => !have.has(e.id)), ...recent];
  }, [older, recent]);

  const unread = useMemo(
    () => (lastSeen === undefined ? 0 : countUnread(recent, lastSeen, userId)),
    [recent, lastSeen, userId]
  );

  return {
    events,
    people,
    unread,
    seenAtOpen,
    loading,
    error,
    reload,
    loadOlder,
    loadingOlder,
    olderDays,
    send,
    remove,
  };
}
