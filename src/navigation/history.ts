// Lịch sử cho nút quay lại Android: mỗi bước là màn đang xem + Hub có mở hay không.
export type NavEntry<V extends string> = { view: V; hub: boolean };
export type NavState<V extends string> = {
  cur: NavEntry<V>;
  past: NavEntry<V>[];
};

export const MAX_HISTORY = 30;

const same = <V extends string>(a?: NavEntry<V>, b?: NavEntry<V>) =>
  !!a && !!b && a.view === b.view && a.hub === b.hub;

export const navStart = <V extends string>(view: V): NavState<V> => ({
  cur: { view, hub: false },
  past: [],
});

export function navGo<V extends string>(
  s: NavState<V>,
  next: NavEntry<V>
): NavState<V> {
  if (same(s.cur, next)) return s;
  return { cur: next, past: [...s.past, s.cur].slice(-MAX_HISTORY) };
}

// Về màn đang nằm ngay dưới lịch sử thì bỏ bước đó, để không phải bấm lùi hai lần cùng một màn.
function settle<V extends string>(
  past: NavEntry<V>[],
  cur: NavEntry<V>
): NavState<V> {
  return same(past.at(-1), cur)
    ? { cur, past: past.slice(0, -1) }
    : { cur, past };
}

// Đổi màn mà không thêm bước (vd. Kiểm kho xong tự về Tồn kho: lùi không quay lại màn đã xong).
export const navReplace = <V extends string>(
  s: NavState<V>,
  view: V
): NavState<V> => settle(s.past, { view, hub: false });

// Mở Hub đã đẩy bước "Hub đóng" vào lịch sử; đóng Hub thì bỏ bước đó để lùi không mở lại Hub.
export const navCloseHub = <V extends string>(s: NavState<V>): NavState<V> =>
  s.cur.hub ? settle(s.past, { view: s.cur.view, hub: false }) : s;

export const navToggleHub = <V extends string>(s: NavState<V>): NavState<V> =>
  s.cur.hub ? navCloseHub(s) : navGo(s, { view: s.cur.view, hub: true });

// null = hết lịch sử, để hệ thống xử lý (thoát app).
export function navBack<V extends string>(s: NavState<V>): NavState<V> | null {
  if (s.cur.hub) return navCloseHub(s);
  const prev = s.past.at(-1);
  return prev ? { cur: prev, past: s.past.slice(0, -1) } : null;
}
