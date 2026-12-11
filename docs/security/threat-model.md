# Mô hình mối đe dọa CYS

Cập nhật 08/12/2026 (mốc S8). Mức áp dụng: OWASP ASVS L1, MASVS-L1 cho app Android. Vai trò theo [ADR 0002](../adr/0002-vai-tro-quan-tri-cap-cao.md): Nhân viên, Quản trị quán, Quản trị cấp cao.

## Tài sản cần bảo vệ

| Tài sản                                                         | Nằm ở                                      | Ai được đọc/ghi                                                                       |
| --------------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------- |
| Sổ kho (biến động, đơn hàng, nhận hàng, Đang dùng, Bàn giao ca) | Postgres, bảng có `branch_id`              | Thành viên đang hoạt động của Chi nhánh đó                                            |
| Danh mục, cài đặt Chi nhánh, Nhật ký                            | Postgres                                   | Thành viên đọc; Quản trị quán sửa phần quản trị; Nhật ký chỉ đọc qua RPC `audit_feed` |
| Tài khoản (email, mật khẩu, khóa/mở)                            | Supabase Auth, Edge Function `admin-users` | Quản trị quán trong Chi nhánh mình; cấp cao toàn hệ thống                             |
| Khóa Gemini, service role                                       | Secret của Supabase                        | Chỉ Edge Function                                                                     |
| File APK phát hành                                              | Storage `app-releases` (đọc công khai)     | Chỉ cấp cao ghi                                                                       |
| Phiên đăng nhập, nháp Kiểm kho                                  | AsyncStorage trên máy                      | Người đang cầm máy                                                                    |
| Sổ kho đã tải (bản lưu để mở app nhanh)                         | App: thư mục cache riêng; web: IndexedDB   | Người đang cầm máy                                                                    |

## Ranh giới tin cậy và luồng dữ liệu

1. **App (Android/web) → Supabase REST/Realtime** bằng anon key + JWT người dùng. App không được tin: mọi kiểm quyền nằm ở RLS và RPC.
2. **App → Edge Function `admin-users`**: xác thực bằng `getUser()`, vai trò đọc từ DB, gọi Auth Admin API bằng service role.
3. **App → Edge Function `read-supplier-order` → Gemini**: ảnh đơn nhà cung cấp ra khỏi hệ thống tới Google. Kết quả chỉ là gợi ý, người dùng xác nhận trước khi ghi sổ.
4. **App ← Storage `app-releases`**: app tải `latest.json` và APK qua HTTPS để tự cập nhật.
5. **Máy dev → Supabase** (`scripts/publish-apk.mjs`, `import-catalog.ts`): đăng nhập bằng tài khoản cấp cao trong `.env`, không dùng service role.

## Mối đe dọa và cách chặn

| #   | Mối đe dọa (STRIDE)                                                                                 | Cách chặn hiện có                                                                                                                                                                                                                                              | Kiểm bằng                                      |
| --- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| T1  | Người quán khác đọc/ghi dữ liệu quán mình (Info disclosure, Tampering)                              | RLS `private.is_active_member(branch_id)` mọi bảng; khóa ngoại tổng hợp `(branch_id, …)` chặn trỏ chéo                                                                                                                                                         | `supabase/tests/rls_*.sql`                     |
| T2  | Tài khoản đã khóa vẫn dùng token cũ (Elevation)                                                     | `is_active_member` kiểm `is_locked`; tín hiệu `user-lock` làm app tự kiểm lại                                                                                                                                                                                  | `rls_members.sql`                              |
| T3  | Nhân viên gọi việc của Quản trị qua REST/RPC (Elevation)                                            | RPC `security definer` kiểm `is_branch_admin`/owner ở đầu hàm, `search_path = ''`, chỉ cấp `authenticated`                                                                                                                                                     | `rls_admin_tools.sql`, `rls_owner.sql`, …      |
| T4  | Sửa hoặc xóa sổ kho để che thiếu hụt (Repudiation)                                                  | `stock_movements` chỉ ghi thêm (không cấp update/delete); Nhật ký ghi bằng trigger, client không ghi được                                                                                                                                                      | `rls_stock.sql`, `rls_audit_log.sql`           |
| T5  | Số lượng không hợp lệ (NaN, Infinity, cực lớn) làm hỏng tổng tồn (Tampering)                        | Check `abs(qty) < 1e9` trên mọi cột số lượng; chuỗi tự do có giới hạn độ dài                                                                                                                                                                                   | `s8_security.sql`                              |
| T6  | Lạm dụng đọc ảnh làm tốn hạn mức Gemini, ảnh lớn làm sập hàm (DoS)                                  | Giới hạn 6 ảnh, 8 MB/ảnh, MIME; chặn body > 50 MB; trừ lượt 60/ngày/Chi nhánh trước khi gọi Gemini                                                                                                                                                             | `readOrderLogic.test.ts`, `rls_read_quota.sql` |
| T7  | Output Gemini bị ảnh “tiêm lệnh” (Tampering)                                                        | Output parse theo schema, chỉ là gợi ý; người dùng xem bảng so sánh rồi mới ghi                                                                                                                                                                                | `readOrderLogic.test.ts`                       |
| T8  | Lộ khóa/token trong repo công khai (Info disclosure)                                                | `.env` gitignore; app chỉ có anon key; gitleaks quét lịch sử và chặn ở pre-commit                                                                                                                                                                              | `gitleaks git` (08/12: sạch)                   |
| T9  | APK giả qua kênh tự cập nhật (Tampering)                                                            | Bucket chỉ cấp cao ghi; HTTPS; Android chặn cài đè APK khác khóa ký                                                                                                                                                                                            | Policy storage, xem rủi ro còn lại R1          |
| T13 | Quản trị xóa dấu vết, thao tác tài khoản không rõ ai làm (Repudiation)                              | `reset_branch_activity` chỉ cấp cao và giữ Nhật ký; `admin-users` ghi qua RPC `admin_member_write` (chỉ service role) nên Nhật ký có người làm, kể cả đặt lại mật khẩu                                                                                         | `s8_security.sql`, `rls_admin_tools.sql`       |
| T14 | Nhân viên sửa Danh mục (ẩn món, đổi quy cách) qua REST (Elevation)                                  | Policy thêm/sửa `items`, `item_groups` chỉ `is_branch_admin`                                                                                                                                                                                                   | `rls_catalog.sql`                              |
| T15 | Người sau trên máy dùng chung thấy nháp Kiểm kho, kết quả đọc đơn của người trước (Info disclosure) | Đăng xuất xóa `count-draft:`, `read-order:`, tên người đặt (`src/lib/localData.ts`)                                                                                                                                                                            | `localData.test.ts`                            |
| T17 | Người sau trên máy dùng chung thấy sổ kho quán của người trước (Info disclosure)                    | Đăng xuất/bị khóa xóa bản lưu sổ (`clearMovementCaches`: chờ lần ghi đang chạy, lần tải đang dở không ghi lại); app lưu trong thư mục riêng của app, web theo origin; bản lưu hỏng/bị sửa chỉ ảnh hưởng hiển thị, lệch số dòng thì tải lại đủ, quyền vẫn ở RLS | `api.test.ts`, `localData.test.ts`             |
| T16 | Người không phải cấp cao tự nâng mình lên Quản trị cấp cao, hoặc cấp cao bị bỏ hết (Elevation)      | RPC `set_owner` xếp hàng bằng advisory lock rồi mới kiểm `is_owner()` (hai cấp cao bỏ nhau cùng lúc thì người sau bị từ chối); không tự bỏ chính mình nên luôn còn người cấp cao; không nâng tài khoản khóa; ghi Nhật ký (người làm + email)                   | `set_owner.sql`                                |
| T10 | Lấy phiên/nháp từ máy qua sao lưu (Info disclosure)                                                 | `android.allowBackup = false`                                                                                                                                                                                                                                  | `app.json`                                     |
| T11 | Lỗi lộ chi tiết nội bộ (Info disclosure)                                                            | Lỗi trả câu chung tiếng Việt; chi tiết chỉ ở log Edge Function                                                                                                                                                                                                 | Review                                         |
| T12 | Thư viện có lỗ hổng (Supply chain)                                                                  | `npm audit --omit=dev` trước commit; cài gói bằng `npx expo install`                                                                                                                                                                                           | 08/12: không còn critical/high                 |

## Rủi ro còn lại (đã biết, chấp nhận hoặc chờ ticket)

- **R1** APK tự cập nhật không kiểm băm riêng. Băm đặt trong `latest.json` cùng bucket không chặn được kẻ ghi được bucket (ghi cả hai), nên không làm; chặn thật là Android từ chối cài đè APK khác khóa ký. Còn hở: tài khoản cấp cao bị lộ và người dùng gỡ app rồi tự cài file lạ.
- **R4** Kênh `user-lock:<uid>` là kênh công khai: người cùng quán gửi được tín hiệu giả (chỉ làm app kiểm lại quyền).
- **R5** Máy chủ không kiểm Lô nguồn đủ số khi Trả hàng hư/Sửa NSX (`shortcut:` S4).
- **R7** `npm audit` còn 3 mục mức trung bình (minimatch trong công cụ build của expo), chỉ sửa được bằng cách hạ expo.
- **R9** Phiên hết hạn mà không bấm Đăng xuất (token bị thu hồi) thì bản lưu sổ và nháp trên máy còn tới lần đăng xuất sau; người khác quán đăng nhập máy đó không đọc được vì bản lưu theo Chi nhánh.
- **R8** Supabase Auth chưa bật kiểm mật khẩu đã lộ (HaveIBeenPwned).

## Công cụ và cổng

- Mỗi thay đổi: `code-review` 3 trục + `owasp-gate` G3–G4 (`/security-review`, `npm audit --omit=dev`, gitleaks ở pre-commit).
- Bảng/RPC mới: test SQL có ca xấu (quán khác, Nhân viên gọi việc Quản trị, tài khoản khóa).
- Trước khi đăng APK hoặc deploy Edge Function: G5 + deploy-checklist.
- Định kỳ: `get_advisors` (security) của Supabase, `gitleaks git` toàn lịch sử.
