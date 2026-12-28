# DESIGN.md: hướng giao diện CYS

Viết lại từ code đang chạy (`src/theme/themes.ts`, `src/ui/motion.ts`, các màn web admin). Đây là dữ liệu thiết kế, sửa ở code thì sửa luôn ở đây.

## Ai dùng, ở đâu

- **App điện thoại:** nhân viên quán đồ uống ghi dùng, kiểm kho, nhận hàng giữa giờ làm, tay ướt, ánh sáng quầy. Cần chữ to, nút to (tối thiểu 44px), một việc một màn.
- **Web admin:** Quản trị quán và Quản trị cấp cao ngồi máy tính (đôi khi điện thoại) để quản lý Người dùng, Danh mục, Nhật ký, nhiều Chi nhánh. Cần đọc nhanh bảng, ít bấm.

## Tính cách

Ấm, gọn, thân thiện như sổ tay của quán; không "công nghệ", không lạnh. Chủ đề mặc định **Hồng nơ** (màu và nơ là dấu nhận diện của quán), đổi được sang **Xanh trắng** trên từng máy.

Dial: ENERGY 1 / RHYTHM 1 / MOTION 1 (công cụ làm việc hằng ngày: yên, đều, chỉ chuyển cảnh ngắn có lý do).

## Màu (giữ 1 màu nhấn + trạng thái)

| Vai trò         | Hồng nơ           | Xanh trắng        | Dùng cho                                  |
| --------------- | ----------------- | ----------------- | ----------------------------------------- |
| `bg`            | #FFF5F8           | #F5F8FC           | nền trang                                 |
| `surface`       | #FFFFFF           | #FFFFFF           | thẻ, ô nhập                               |
| `line`          | #F6D3E0           | #DCE5F0           | viền, kẻ bảng                             |
| `accent`        | #E0508A           | #1D6FE0           | tab/mục đang chọn, viền ô đang gõ         |
| `accentDeep`    | #BE356B           | #1450B0           | nút chính, chữ nút viền                   |
| `accentSoft`    | #FDE6EF           | #E8F1FD           | nền mục đang chọn, đầu bảng, nhãn vai trò |
| `ink` / `muted` | #4A2235 / #8A5A6E | #102A43 / #5A6E87 | chữ chính / phụ                           |
| `night`         | #2E1422           | #0B1D31           | nền tối bảng Hướng dẫn (chữ trắng)        |

Trạng thái dùng chung hai chủ đề: đỏ #B83232 (nền #FCE9E9) cho khóa, lỗi, xóa; vàng #8F530A cho cảnh báo; xanh lá #146F4D cho đã xong. Dải màu `gradFrom → gradTo` chỉ dùng cho logo.

## Chữ

Be Vietnam Pro (400/500/600/700): thiết kế cho tiếng Việt, dấu không chồng nhau ở cỡ nhỏ. Tiêu đề trang 24/700, tiêu đề thẻ 18/700, chữ thường 16, nhãn đầu bảng 11/700 chữ hoa (chỉ ở đầu bảng, để tách khỏi dữ liệu).

## Hình khối

- Bo góc: 8 cho nút và ô nhập, 16 cho thẻ/bảng, 20 cho hộp xác nhận. Không bo tròn kiểu viên thuốc.
- Không đổ bóng; tách lớp bằng viền `line` và nền `surface` trên `bg`. Ngoại lệ duy nhất: Toast nổi đè lên nội dung (user chốt 14/12/2026) dùng một bóng mềm để tách khỏi danh sách bên dưới.
- Gọn chữ (user chốt 09/12/2026): đóng khung/hộp bằng nút X (`src/ui/CloseButton.tsx`), không dùng chữ "Đóng"; nút lưu chỉ ghi "Lưu"; không để ví dụ hay đoạn hướng dẫn trên màn. Cách dùng và cách gõ (1T+3, 2+95%, ngày 28/10) nằm trong bảng Hướng dẫn (`src/guide/`), mở bằng nút ? cạnh logo ở Tồn kho, tự mở mục lục lần đầu vào app trên máy. Phần dễ chỉ giới thiệu một trang; chỗ khó (gõ số/ngày, Kiểm kho, Lô, Đặt → Nhận → Thiếu, Đọc ảnh đơn, Thông tin món) có nhiều trang, mỗi trang một hoạt cảnh tự chạy lặp (gõ từng ký tự hoặc vòng sáng bấm nút), giảm chuyển động thì đứng yên. Chỗ nhiều bước (Kiểm kho, Ghi ngày cho Lô, Đặt hàng, Nhận hàng, Đọc ảnh đơn, Xuất ảnh, Ghi dùng) dùng clip quay màn hình thật thay hoạt cảnh (`assets/guide/*.mp4`, `expo-video`): quay trên Chi nhánh Quán Mẫu dữ liệu hư cấu, cắt khung 4:5 vùng thao tác, 720×900, không tiếng, ≤500 KB/clip, đóng gói trong app (xem được khi mất mạng); tự chạy lặp, giảm chuyển động thì đứng ở khung đầu và có nút Phát/Tạm dừng góc dưới phải khung. Bảng phủ kín màn nền `night` (Hồng nơ #2E1422 tím mận, Xanh trắng #0B1D31 xanh than; chữ trắng, `accent` trên nền này ≥3:1), rõ dần khi mở và mờ dần khi đóng; mỗi trang là khung minh họa dọc 4:5 nền `surface` có 4 góc viền màu `accent`, chú thích canh giữa bên dưới (cuộn khi dài), đáy là thanh trang gồm các vạch ngang bấm được + hình thoi ở trang đang xem, mũi tên hai bên, trang cuối nút Xong. Lật bằng vuốt ngang hoặc chạm nửa trái/phải khung; trang mới trượt vào từ phía lật (~40% bề ngang, 260 ms) và rõ dần. Nút quay lại Android: đang xem chủ đề thì về mục lục, ở mục lục thì đóng. Nút phụ ít dùng thành icon có `accessibilityLabel` (gửi tin Bàn giao ca = máy bay giấy; xem món lệch lần trước = đồng hồ, cạnh ô Tìm món) để không bấm nhầm và gọn hàng.
- Nút chính: nền `accentDeep`, chữ trắng. Nút phụ: viền `accentDeep`, chữ `accentDeep`. Nút nguy hiểm trong hộp xác nhận: nền đỏ.

## Web admin

- Khung: thanh bên trái (≥ 900px) gồm logo + "Quản trị" (hoặc "Quản trị cấp cao"), ô chọn Chi nhánh dạng menu (`src/ui/Menu.tsx`) cho Quản trị cấp cao hoặc tên quán cho Quản trị quán, danh sách trang có icon, Hệ thống (Quản trị cấp cao), Mở app tồn kho, tài khoản và Đăng xuất ở đáy; hẹp hơn thì thanh trên gồm ô chọn quán và hàng tab cuộn ngang. Mục đang chọn: nền `accentSoft` + chữ `accentDeep` đậm (không chỉ đổi màu).
- Bảng: đầu bảng nền `accentSoft`, dòng cách nhau bằng kẻ `line`; hẹp thì thành danh sách thẻ. Dòng bảng chỉ có dữ liệu + nút ba chấm (`src/ui/Menu.tsx`); thao tác nguy hiểm (Khóa, Hủy) nằm trong menu, chữ đỏ, có hộp xác nhận. Một thao tác duy nhất thì để nút thường. Nút thêm (Thêm người dùng, Tạo Chi nhánh) ở đầu trang, mở hộp nổi; không để form hiện sẵn. Bộ lọc gọn một hàng (ô tìm + bộ chọn dạng menu + nhóm nút ngày).
- Trang Tổng quan (Quản trị cấp cao, trang mở đầu): 4 ô số bấm để đổi danh sách bên dưới → thẻ từng quán, quán gấp nhất trước, bấm để chỉ xem quán đó → bảng chờ nhà cung cấp hoặc Lô hết hạn, cạnh cột "Hết hạn 7 ngày tới" (≥ 1200px, hẹp hơn thì xếp dưới).
- Ngoại lệ chuyển động cho Tổng quan và Số liệu (user duyệt 29/12/2026, `src/ui/entrance.tsx`): thẻ trồi lên so le, số chạy lên, cột mọc từ đáy; chạy một lần khi mở, chỉ transform/opacity, bật giảm chuyển động thì hiện ngay. Rê chuột thì viền đổi sang `accent`.
- Mỗi màn có trạng thái đang tải (`Loading`), lỗi (nêu lý do + nút Thử lại), rỗng (nói vì sao rỗng).

## Chuyển động

Màn mới: mờ dần + trượt nhẹ 180–220ms; giảm chuyển động thì chỉ mờ. Chuyển tab: các màn giữ lại xếp chồng, màn ẩn trong suốt và không nhận chạm (không dùng `display: none` trên điện thoại: bật lại bắt dựng bố cục cả màn, ~150 ms một khung). Nút bấm (`src/ui/Pressable.tsx`): nhấn thì mờ còn 72% và thu 2% (80 ms vào, 160 ms ra). Bảng nổi trên nền mờ: nền mờ dần, thẻ trượt lên 28px trong 220 ms; hộp xác nhận phóng từ 96% (`src/ui/SheetRise.tsx`). Bảng toàn màn (Sửa món, Bàn giao ca, Xuất ảnh) trượt lên từ dưới. Không có hiệu ứng lặp, trừ một ngoại lệ (user chốt 08/12/2026): Hub dạng quạt ngay trên nút Hub, các ô so le hai tầng có khoảng trống giữa nhau. Mở: dải nối chạy lần lượt từ Hub tới từng ô và rõ dần; đóng: dải rút ngược về Hub, ô mở sau thu trước, rồi nền tắt. Dải nối không vẽ đường liền mà là hạt sáng mờ chạy từ Hub ra (to nhỏ, nhanh chậm, lượn nhẹ khác nhau; Hồng nơ: trái tim nhỏ dựng đứng); thỉnh thoảng mỗi dải lóe một lần (Xanh trắng: tia điện mảnh, Hồng nơ: vệt sao lấp lánh). Hiệu ứng đứng yên chạy suốt lúc Hub mở, dừng khi đóng Hub hoặc app ra nền (user chốt 09/12/2026: tự dừng sau 20 giây làm hạt kẹt tại chỗ, nhìn như đơ); giảm chuyển động thì chỉ mờ, không chạy hạt. Nền sau Hub mờ nhẹ dạng kính (expo-blur, Android dưới 12 chỉ phủ mờ không nhòe); mọi ô chức năng cùng màu (`accentSoft` + icon `accentDeep`), nhãn không có khung, dùng quầng sáng màu `surface` quanh chữ để dễ đọc.

## Dấu nhận diện

Logo lục giác có dải hồng và chiếc nơ cạnh logo ở chủ đề Hồng nơ (màn đăng nhập, Menu). Nhãn vai trò dạng ô chữ nền `accentSoft` bo 6. Nhãn Beta (chỉ ô Mini game trong bảng Chức năng) đè lên góc ô, nền `accentDeep`, chữ `onAccent`, bo 6, để không làm ô cao thêm.

## Chủ đề game Pha Lẹ Kẻo Trễ

Game có chủ đề riêng, khác hẳn app (mọi màn game, không đổi theo Hồng nơ/Xanh trắng): kiểu kẹo ngọt của game di động nhưng trong và sạch, nền sáng, màu tươi vừa phải (bạc hà, vàng xoài, tím nho). Tên game là bảng hiệu treo trên quầy, chữ dày có viền và bóng nhiều lớp; font Baloo 2 cho tên game, nút to và điểm, chữ nhỏ vẫn Be Vietnam Pro. Nút thao tác cùng một kiểu (tròn to, biểu tượng + 1–2 chữ), màu theo loại: lấy xanh lá, bỏ đỏ, xem xám, dụng cụ vàng. Cảnh chơi là 3D, chữ và nút ở lớp 2D phủ trên. Chi tiết: `docs/specs/game-pha-che.md` §5.2b.
