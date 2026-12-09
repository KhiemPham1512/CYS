# Spec: trang Quản trị gọn (web admin)

Mục tiêu: trang Quản trị dễ nhìn, dễ tìm. Mỗi dòng bảng chỉ còn dữ liệu + một nút ba chấm (menu), thao tác ít dùng và thao tác nguy hiểm nằm trong menu. "Sửa hàng loạt" thôi là trang riêng, chuyển vào menu ba chấm của Danh mục. Nhật ký lọc gọn một hàng, nhóm theo ngày, và là nơi Quản trị sửa/hủy Ghi dùng bấm nhầm trong ngày (của bất kỳ ai cùng quán).

Hướng giao diện: `DESIGN.md` (Hồng nơ, ENERGY 1 / RHYTHM 1 / MOTION 1). Đọc phần "Hình khối", "Web admin", "Chuyển động".

## Quy tắc chung (mọi phần)

- Không thêm thư viện. React Native + react-native-web (Expo SDK 58). Dùng `Pressable` từ `src/ui/Pressable`, `Text`/`TextInput` từ `src/ui/`, `themedStyles` + màu `c.*` của `Palette` (không mã màu cứng).
- Hộp nổi: `Modal animationType="fade" transparent` + thẻ `SheetRise` (mẫu: `src/components/ItemQtyModal.tsx`). Đóng bằng `CloseButton` (nút X, `src/ui/CloseButton.tsx`). Nút lưu ghi "Lưu".
- Xác nhận việc nguy hiểm: `confirmAction` (`src/ui/confirm.ts`) với `destructive: true`.
- Không thêm câu hướng dẫn, ví dụ, ghi chú giải thích trên màn. Chỉ giữ thông báo cần: lỗi, "Đã lưu", trạng thái rỗng.
- Không dùng ký tự gạch dài (em dash). Chữ tiếng Việt có dấu.
- Nút cao tối thiểu 44px. Nút chỉ có icon phải có `accessibilityLabel`. Mục đang chọn: nền `accentSoft` + chữ `accentDeep` đậm (không chỉ đổi màu).
- Không đổ bóng. Bo góc: 8 cho nút/ô nhập/menu, 16 cho thẻ/bảng, nhãn trạng thái bo 6.
- Giữ trạng thái đang tải (`Loading`), lỗi (lý do + nút "Thử lại"), rỗng.
- Comment trong code: tiếng Việt, một dòng, chỉ nói "vì sao".

## A. Nền tảng (làm trước)

### A1. Icon mới trong `src/ui/icons.tsx` (thêm vào `GlyphKey` và `GLYPHS`, nét theo bộ Glyph sẵn có)

- `more`: `["circle",{cx:5,cy:12,r:1}]`, `["circle",{cx:12,cy:12,r:1}]`, `["circle",{cx:19,cy:12,r:1}]`
- `users`: `p("M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2")`, `["circle",{cx:9,cy:7,r:4}]`, `p("M22 21v-2a4 4 0 0 0-3-3.87")`, `p("M16 3.13a4 4 0 0 1 0 7.75")`
- `package`: `p("M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z")`, `p("M12 22V12")`, `p("m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7")`
- `settings`: `p("M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z")`, `["circle",{cx:12,cy:12,r:3}]`
- `external`: `p("M15 3h6v6")`, `p("M10 14 21 3")`, `p("M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6")`
- `check`: `p("M20 6 9 17l-5-5")`
- `chevDown`: `p("m6 9 6 6 6-6")`

### A2. `src/ui/menuPosition.ts` (hàm thuần) + `src/ui/menuPosition.test.ts`

```ts
export type Rect = { x: number; y: number; width: number; height: number };
export function menuPosition(
  anchor: Rect, // vị trí nút mở menu (measureInWindow)
  menu: { width: number; height: number },
  viewport: { width: number; height: number },
  margin = 8
): { top: number; left: number };
```

- Mặc định: menu nằm dưới nút, cách 4px (`top = anchor.y + anchor.height + 4`), mép phải menu thẳng mép phải nút (`left = anchor.x + anchor.width - menu.width`).
- Tràn đáy (`top + menu.height > viewport.height - margin`): đặt lên trên nút (`top = anchor.y - menu.height - 4`), rồi kẹp `top >= margin`.
- `left` kẹp trong `[margin, viewport.width - menu.width - margin]`; nếu menu rộng hơn khung thì `left = margin`.
- Test: chỗ rộng (dưới, canh phải), sát đáy (lật lên), sát trái (kẹp margin), sát phải, menu cao hơn khung (top = margin), menu rộng hơn khung.

### A3. `src/ui/Menu.tsx`: menu thả xuống dùng chung

```ts
export type MenuItem = {
  key: string;
  label: string;
  onPress: () => void;
  danger?: boolean; // chữ màu c.red (Khóa, Hủy)
  selected?: boolean; // dấu check bên phải + chữ đậm (dùng cho bộ chọn)
  disabled?: boolean;
  divider?: boolean; // kẻ ngang phía trên mục này
};
export function Menu(props: {
  items: MenuItem[];
  label: string; // accessibilityLabel của nút mở, ví dụ "Thao tác cho a@b.c"
  trigger?: ReactNode; // mặc định: Glyph "more" màu c.muted size 20
  triggerStyle?: StyleProp<ViewStyle>; // ghi đè khung nút mở (bộ chọn có viền)
  width?: number; // mặc định 220
  disabled?: boolean;
}): JSX.Element;
```

- Nút mở: `Pressable` có ref, `accessibilityRole="button"`, `accessibilityState={{ expanded: open, disabled }}`, mặc định vùng bấm 44x44 canh giữa icon, bo 8, nền `accentSoft` khi hover/nhấn (style dạng hàm `({ pressed, hovered })`).
- Bấm: `ref.measureInWindow((x, y, w, h) => ...)` rồi mở. Hộp: `Modal transparent animationType="fade" onRequestClose={close}` (web: Esc đóng). Bên trong: lớp `Pressable` phủ toàn màn, trong suốt, không làm mờ, `accessibilityLabel="Đóng menu"`, bấm thì đóng. Thẻ menu `position: "absolute"` tại `menuPosition(...)` với `useWindowDimensions()`; chiều cao ước lượng `items × 44 + số divider × 9 + 8`, đo lại bằng `onLayout` rồi đặt lại.
- Thẻ menu: nền `c.surface`, viền 1px `c.line`, bo 8, padding dọc 4, `accessibilityRole="menu"`.
- Mục: `Pressable` cao 44, padding ngang 14, `accessibilityRole="menuitem"`, `accessibilityState={{ selected, disabled }}`; chữ 15 màu `c.ink` (`danger` → `c.red`; `selected` → đậm 600 + `Glyph "check"` màu `c.accentDeep` size 18 bên phải); hover/nhấn nền `c.accentSoft`; `disabled` → mờ 0.5, không bấm được. Bấm mục: đóng menu trước rồi gọi `onPress`.
- `disabled` của Menu: nút mở mờ 0.5, không mở.

### A4. `src/ui/PageHeader.tsx`

Thêm `right?: ReactNode`. Bố cục: hàng ngang, `alignItems: "center"`, `flexWrap: "wrap"`, gap 12; khối trái (tiêu đề + dòng phụ canh baseline như cũ) `flex: 1, minWidth: 200`; khối phải (`right`) là hàng ngang gap 8.

## B1. Nhật ký (`src/admin/AuditScreen.tsx`, `src/admin/auditView.ts`, `src/admin/auditView.test.ts`)

Máy chủ (migration `20261209100000_audit_feed_use_id.sql`, Claude áp riêng) thêm vào `new_data` của dòng sổ kho (`table_name === "stock_movements"`): `id` (uuid dòng sổ) và `voided` (boolean: dòng đã bị hủy). Kiểu `AuditRow` không đổi (`new_data` là Json). Trước khi migration được áp, hai khóa này không có: UI phải chạy bình thường, chỉ không hiện menu sửa.

### `auditView.ts` (hàm thuần, có test)

```ts
export type AuditCategory = "use" | "stock" | "order" | "catalog" | "account";
export const AUDIT_CATEGORIES: { key: AuditCategory; label: string }[] = [
  { key: "use", label: "Ghi dùng" },
  { key: "stock", label: "Kho" },
  { key: "order", label: "Đặt và Nhận hàng" },
  { key: "catalog", label: "Danh mục" },
  { key: "account", label: "Tài khoản và quán" },
];
type RowLike = {
  table_name: string;
  action: string;
  logged_at: string;
  item_id: string | null;
  new_data: unknown;
};
export function auditCategory(
  row: Pick<RowLike, "table_name" | "action" | "new_data">
): AuditCategory;
export function groupByDay<T extends { logged_at: string }>(
  rows: readonly T[],
  today: string
): { day: string; label: string; rows: T[] }[];
export type FixableUse = { id: string; itemId: string; qty: number };
export function fixableUse(row: RowLike, today: string): FixableUse | null;
export type DatePreset = "all" | "today" | "7d" | "custom";
export function presetRange(
  preset: "all" | "today" | "7d",
  today: string
): { from: string | null; to: string | null };
export function addDays(day: string, n: number): string; // "yyyy-mm-dd" ± n ngày, tính theo UTC để không lệch múi giờ
```

- `auditCategory`: `stock_movements` với `action` `use` → "use"; `void` mà `new_data.note === "rollback"` → "stock"; `void` khác → "use"; các `action` khác → "stock". `stock_rollback`, `branch_reset` → "stock". `purchase_order_lines`, `purchase_receipts` → "order". `items`, `item_groups` → "catalog". Còn lại → "account".
- `groupByDay`: ngày của dòng = `localDate(logged_at)` (`src/stock/ledger.ts`, giờ Việt Nam). Giữ nguyên thứ tự dòng (đã mới nhất trước); nhóm liền nhau cùng ngày. `label`: hôm nay → "Hôm nay", hôm qua (`addDays(today, -1)`) → "Hôm qua", còn lại "dd/mm/yyyy".
- `fixableUse`: trả về `{ id, itemId, qty }` chỉ khi: `table_name === "stock_movements"`, `action === "use"`, `new_data.id` là chuỗi, `new_data.voided !== true`, `item_id` khác null, `new_data.qty` là số > 0, và `localDate(logged_at) === today` (DB chỉ cho hủy Ghi dùng trong ngày). Ngược lại null. `new_data` có thể null hoặc không phải object.
- `presetRange`: "all" → hai null; "today" → `{ from: today, to: today }`; "7d" → `{ from: addDays(today, -6), to: today }`.
- Test đủ các nhánh trên, gồm qua tháng/năm cho `addDays`, mốc 0h giờ VN cho `groupByDay` (ví dụ `2026-12-08T17:30:00Z` là 00:30 ngày 09/12 giờ VN).

### Màn `AuditScreen`

- `today = localDate(new Date().toISOString())`.
- Tiêu đề: `PageHeader title="Nhật ký thay đổi"`.
- Hàng lọc (một hàng, xuống dòng khi hẹp, gap 8, `alignItems: "center"`):
  1. Ô "Tìm món" (`flex: 1`, `minWidth: 180`, `maxWidth: 320`, cao 44).
  2. Bộ chọn người: `Menu` với `trigger` là khung có viền (cao 44, viền `c.line`, bo 8, nền `c.surface`, padding ngang 12): chữ "Người: <tên hoặc Tất cả>" + `Glyph "chevDown"` 16. Mục: "Tất cả" + từng người (tên hiển thị, không có thì email), `selected` theo đang chọn. `label="Lọc theo người"`.
  3. Bộ chọn loại: như trên, "Loại: <nhãn hoặc Tất cả>", mục "Tất cả" + `AUDIT_CATEGORIES`. `label="Lọc theo loại"`. Lọc ở máy trên các dòng đã tải (cùng kiểu với lọc tên món; sửa câu `shortcut:` có sẵn cho cả hai).
  4. Nhóm nút ngày liền nhau trong một khung viền: "Tất cả" | "Hôm nay" | "7 ngày" | "Chọn ngày"; nút đang chọn nền `accentSoft`, chữ `accentDeep` đậm, `accessibilityState={{ selected }}`. Mặc định "Tất cả". "Chọn ngày" hiện thêm hai ô nhỏ (rộng 110) placeholder "Từ dd/mm" và "Đến dd/mm" dùng `dateOrNull` sẵn có, sai thì viền đỏ + "Ngày không hợp lệ".
  5. Nút chữ "Xóa lọc" chỉ hiện khi có bộ lọc nào khác mặc định.
- Bảng (rộng, `wide`): một thẻ bảng (nền `c.surface`, viền `c.line`, bo 16, `overflow: hidden`), đầu bảng nền `accentSoft`, nhãn 11/700 chữ hoa: GIỜ (rộng 64), AI (flex 1.2), MÓN / ĐỐI TƯỢNG (flex 2), THAY ĐỔI (flex 3), cột cuối rộng 52 không nhãn. Trước mỗi nhóm ngày: dòng tiêu đề nền `c.bg`, chữ 13/700 `c.accentDeep`: "Hôm nay · 09/12" (nhãn + " · " + dd/mm; nhóm đã là dd/mm/yyyy thì chỉ ghi nhãn).
  - GIỜ: `localTime(logged_at)` (HH:mm), không gãy dòng.
  - MÓN / ĐỐI TƯỢNG: `item_name` nếu có, không thì `TABLE_LABEL[table_name]` (bỏ tiền tố "Kho: ").
  - THAY ĐỔI: như cũ (cũ → mới); dòng Ghi dùng có `new_data.voided === true` thêm nhãn "Đã hủy" (nền `c.redSoft`, chữ `c.red`, bo 6, cỡ 12).
  - Cột cuối: `Menu` khi `fixableUse(row, today)` khác null và đang có mạng; `label = "Sửa Ghi dùng <tên món>"`. Mục: "Sửa số lượng", rồi "Hủy lần ghi này" (`danger`, `divider`).
- Hẹp: thẻ như cũ, dòng trên: "HH:mm · <ai>", menu ở góc phải thẻ; có tiêu đề nhóm ngày.
- Sửa số lượng: hộp nổi (Modal fade + SheetRise, rộng tối đa 380): tiêu đề "Sửa Ghi dùng" + `CloseButton`; dòng phụ màu `c.muted`: "<tên món> · <ai> · HH:mm"; ô số (`autoFocus`, `keyboardType="decimal-pad"`, giá trị đầu = số hiện tại, `accessibilityLabel="Số lượng mới"`); nút chính "Lưu". Kiểm: đổi "," thành ".", `Number`, phải hữu hạn, > 0 và ≤ 100000, sai thì "Số lượng phải lớn hơn 0". Bằng số cũ thì chỉ đóng. Lưu: `editUse(branchId, { id, item_id }, round4(qty))` (`src/stock/api.ts`, `src/stock/qty.ts`); lỗi thì hiện chữ lỗi trong hộp, giữ hộp; xong thì đóng và tải lại Nhật ký. Nút "Lưu" khóa khi đang lưu.
- Hủy: `confirmAction({ title: "Hủy Ghi dùng <qty> <tên món>?", message: "Của <ai> lúc HH:mm. Số này được trả lại vào tồn kho.", confirmText: "Hủy lần ghi", destructive: true, onConfirm })`; `onConfirm`: `voidUse(branchId, { id, item_id })`; lỗi thì hiện một dòng lỗi màu `c.red` trên bảng (`accessibilityRole="alert"`), xong thì tải lại.
- Dòng cuối "Hiện N dòng mới nhất (tối đa 200)" bỏ; chỉ khi số dòng tải về ≥ 200 thì hiện "Chỉ hiện 200 dòng mới nhất. Chọn ngày để xem cũ hơn."
- Rỗng: có bộ lọc → "Không có thay đổi khớp bộ lọc." + nút "Xóa lọc"; không lọc → "Chưa có thay đổi nào."

## B2. Người dùng và Hệ thống (`src/users/UsersScreen.tsx`, `src/branches/SystemScreen.tsx`, `src/users/userActions.ts`, `src/users/userActions.test.ts`)

### `userActions.ts` (hàm thuần, có test)

```ts
export type UserAction = "reset_password" | "set_admin" | "set_locked";
export function userActions(
  role: CallerRole,
  user: {
    user_id: string;
    is_admin: boolean;
    is_owner: boolean;
    is_locked: boolean;
  },
  currentUserId: string
): UserAction[];
```

Chuyển nguyên luật đang có trong `UsersScreen` (dựa `deniedFor` của `supabase/functions/admin-users/logic.ts`): `set_locked` khi không phải mình và `deniedFor(role, { action: "set_locked", user_id, locked: true }, target)` cho phép; `set_admin` khi không phải mình và `deniedFor(role, { action: "set_admin", user_id, is_admin: !user.is_admin }, target)` cho phép; `reset_password` khi `deniedFor(role, { action: "set_password", user_id, password: "" }, target)` cho phép. Thứ tự trả về: `reset_password`, `set_admin`, `set_locked`. Test: Quản trị quán với Nhân viên, với Quản trị quán khác, với chính mình, với Quản trị cấp cao; Quản trị cấp cao với từng loại (đọc `deniedFor` để biết kết quả đúng).

### `UsersScreen`

- Cả rộng lẫn hẹp đều có `PageHeader title="Người dùng" sub="<N> tài khoản"` với `right`: nút chính "+ Thêm người dùng" (nền `accentDeep`, chữ `onAccent`, cao 44, bo 8) mở hộp nổi chứa `NewUserForm`.
- Bảng rộng (một thẻ, như B1): EMAIL (flex 3; "(bạn)" màu `c.muted`), VAI TRÒ (flex 1.5: nhãn "Cấp cao" nếu `is_owner`, nhãn "Quản trị quán" nếu `is_admin`, không có thì chữ "Nhân viên" màu `c.muted`), TRẠNG THÁI (flex 1.2: "Hoạt động" màu `c.muted` hoặc nhãn đỏ "Đã khóa"), cột cuối rộng 52: `Menu` khi `userActions(...)` không rỗng, `label="Thao tác cho <email>"`. Dòng cao tối thiểu 56. Lỗi của dòng và ô đặt lại mật khẩu (`ResetPasswordForm` có sẵn) hiện ngay dưới email như cũ.
- Mục menu theo `userActions`: "Đặt lại mật khẩu" (mở/đóng `ResetPasswordForm` của dòng), "Cấp Quản trị quán" / "Bỏ Quản trị quán", "Khóa tài khoản" (`danger`, `divider`; hỏi `confirmAction({ title: "Khóa <email>?", message: "Người này bị đăng xuất và không vào app được cho tới khi mở khóa.", confirmText: "Khóa", destructive: true })`) hoặc "Mở khóa" (không hỏi, `divider`). Menu khóa khi mất mạng hoặc đang chạy thao tác.
- Hẹp: mỗi người một thẻ dòng: email + hàng nhãn bên trái, `Menu` bên phải.
- Hộp "Thêm người dùng": Modal fade + SheetRise (rộng 100%, tối đa 420, padding 20, bo 16), hàng tiêu đề "Thêm người dùng" + `CloseButton`; `NewUserForm` giữ logic cũ, bỏ tiêu đề riêng của nó. Tạo xong vẫn hiện "Đã tạo. Gửi email và mật khẩu ban đầu cho người đó." trong hộp và tải lại danh sách.
- Rỗng: "Chi nhánh này chưa có Người dùng." (bỏ câu chỉ tới form).
- Bỏ `SPLIT_LAYOUT` và bố cục form cạnh bảng.

### `SystemScreen`

- `PageHeader title="Hệ thống"` (dòng phụ như cũ) với `right`: nút chính "+ Tạo Chi nhánh" mở hộp nổi chứa `NewBranchForm` (bỏ tiêu đề riêng trong form, hộp có tiêu đề "Tạo Chi nhánh" + `CloseButton`; giữ `confirmAction` và thông báo cũ).
- Thẻ "Chi nhánh" chiếm cả bề ngang (bỏ chia đôi với form). Mỗi dòng giữ nút "Sửa" như cũ (chỉ một thao tác nên không cần menu).
- Thẻ "Người dùng mọi quán": rộng thì dạng bảng: EMAIL (flex 3, "(bạn)"), CHI NHÁNH (flex 1.5), VAI TRÒ (flex 2: các nhãn "Cấp cao", "Quản trị quán", "Đã khóa" như cũ), cột cuối 52 với `Menu` (không có với chính mình), `label="Thao tác cho <email>"`. Mục: "Cấp Quản trị quán"/"Bỏ Quản trị quán" (như cũ), "Chuyển quán" (khi còn quán khác; mở/đóng khung chọn quán đích có sẵn ngay dưới dòng). Hẹp: thẻ dòng, menu bên phải.

## B3. Danh mục (`src/catalog/CatalogScreen.tsx`, `src/catalog/BulkEditScreen.tsx`, `src/catalog/sections.ts`, `src/catalog/sections.test.ts`)

- `buildSections` thêm `opts.groupId?: string | null`: có giá trị thì chỉ trả nhóm đó (vẫn áp tìm kiếm và ẩn món như cũ). Test thêm ca này, ca cũ không đổi.
- `CatalogScreen` chỉ đổi bố cục rộng (`wide`); bố cục điện thoại giữ nguyên.
  - State `bulk` (false) và `groupFilter` (null). `wide && bulk` → chỉ vẽ `<BulkEditScreen branchId={branchId} onClose={() => { setBulk(false); void fetchCatalog(); }} />`.
  - `PageHeader title="Danh mục" sub="<n> món · <m> nhóm"` với `right`: nút chính "+ Thêm món" (khi `canEdit`) rồi `Menu` `label="Thêm thao tác Danh mục"`, mục: "Sửa hàng loạt" (chỉ khi `canEdit`), "Hiện món đã ẩn" (`selected={showHidden}`, bấm thì đảo).
  - Hàng công cụ rộng: ô "Tìm món" + bộ chọn nhóm (`Menu` với `trigger` có viền như B1: "Nhóm: <tên hoặc Tất cả>" + chevDown; mục "Tất cả" + các nhóm theo `compareGroups`; `label="Lọc theo nhóm"`). Bỏ công tắc "Hiện món đã ẩn" ở bố cục rộng (đã vào menu).
  - Bỏ ghi chú "Chỉ Quản trị quán thêm hoặc sửa Danh mục."; giữ ghi chú quán theo quán gốc (readOnly).
- `BulkEditScreen` props thành `{ branchId: string; onClose: () => void }`:
  - Đầu trang: `PageHeader title="Sửa hàng loạt" sub="Danh mục"` với `right` là `CloseButton` (thoát). Thoát khi còn sửa chưa lưu (`updates.length > 0` hoặc `errorCount > 0`): `confirmAction({ title: "Bỏ các sửa chưa lưu?", message: "<n> món chưa lưu sẽ mất.", confirmText: "Bỏ sửa", destructive: true, onConfirm: onClose })`; không thì `onClose()`.
  - Thanh dưới: "Đã sửa <n> món" bên trái; bên phải nút viền "Hoàn tác" (chỉ khi có sửa; xóa hết `edits`) và nút chính "Lưu" như cũ.
  - Trạng thái readOnly và lỗi tải vẫn có nút X thoát.

## C. Khung (`src/admin/AdminConsole.tsx`, `src/navigation/adminWeb.ts`, `src/navigation/adminWeb.test.ts`, `src/admin/ModeChooser.tsx`, `docs/cai-dat.md`, `DESIGN.md`)

- `adminWeb.ts`: `AdminPageKey = "audit" | "users" | "catalog"`; `ADMIN_PAGES` thêm `icon: GlyphKey` (import type từ `../ui/icons`): `{ key: "audit", label: "Nhật ký", icon: "history" }`, `{ key: "users", label: "Người dùng", icon: "users" }`, `{ key: "catalog", label: "Danh mục", icon: "package" }`. Sửa test: 3 mục đúng thứ tự, không còn "bulk".
- `AdminConsole` (giữ props, giữ `key` đổi quán, giữ dòng mất mạng):
  - Thanh bên (rộng): khối đầu: `Logo` 32 + "Quản trị" (hoặc "Quản trị cấp cao") 16/700. Dưới đó ô quán: Quản trị cấp cao → `Menu` `width={232}` với `trigger` là ô có viền cả bề ngang (cao 44, bo 8, nền `c.surface`): `Glyph "building"` + tên quán đang xem (trang Hệ thống thì "Toàn hệ thống") + `Glyph "chevDown"`; mục là các quán (`selected` quán đang xem khi không ở trang Hệ thống), chọn → đổi quán, đang ở Hệ thống thì về trang "audit"; `label="Chọn Chi nhánh"`. Quản trị quán → một hàng tĩnh `Glyph "building"` + tên quán màu `c.muted`.
  - Danh sách trang: mỗi mục `Glyph` (20) + nhãn; đang chọn: nền `accentSoft`, chữ và icon `accentDeep` đậm; không chọn: chữ `c.ink`, icon `c.muted`. Sau 3 trang: kẻ ngang; Quản trị cấp cao thêm "Hệ thống" (`settings`); rồi "Mở app tồn kho" (`external`). Bỏ nhóm "Chi nhánh"/"Trang của quán" và danh sách quán trong thanh bên.
  - Hẹp: hàng 1: `Logo` 28 + (Quản trị cấp cao: ô chọn quán gọn; không: tên quán) + `Account compact`; hàng 2: cuộn ngang các mục có icon: 3 trang, "Hệ thống" (nếu có), "Mở app tồn kho".
  - Bỏ trang "bulk" và import `BulkEditScreen`.
- `ModeChooser.tsx`: mô tả trang Quản trị thành "Nhật ký, Người dùng, Danh mục."
- `docs/cai-dat.md` dòng nói bảng điều khiển: "Nhật ký thay đổi, Người dùng, Danh mục (Sửa hàng loạt nằm trong nút ba chấm của Danh mục)."
- `DESIGN.md` mục "Web admin": cập nhật thanh bên (icon, ô chọn Chi nhánh dạng menu cho Quản trị cấp cao); thêm: "Dòng bảng chỉ có dữ liệu + nút ba chấm (`src/ui/Menu.tsx`); thao tác nguy hiểm (Khóa, Hủy) nằm trong menu, chữ đỏ, có hộp xác nhận. Một thao tác duy nhất thì để nút thường. Nút thêm (Thêm người dùng, Tạo Chi nhánh) ở đầu trang, mở hộp nổi; không để form hiện sẵn. Bộ lọc gọn một hàng (ô tìm + bộ chọn dạng menu + nhóm nút ngày)." Bỏ câu "Form đi cạnh bảng chỉ khi còn đủ chỗ...".

## Không đổi

- Logic lưu (`saveItemEdits`, `createUser`, `setAdmin`, `setLocked`, `resetPassword`, `moveMember`, `createBranch`, `updateBranch`), kiểm tra quyền (`deniedFor`), bố cục điện thoại của `CatalogScreen`, các màn ngoài web admin.
