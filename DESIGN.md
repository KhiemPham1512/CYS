# DESIGN.md: hướng giao diện CYS

Viết lại từ code đang chạy (`src/theme/themes.ts`, `src/ui/motion.ts`, các màn web admin). Đây là dữ liệu thiết kế, sửa ở code thì sửa luôn ở đây.

## Ai dùng, ở đâu

- **App điện thoại:** nhân viên quán đồ uống ghi dùng, kiểm kho, nhận hàng giữa giờ làm, tay ướt, ánh sáng quầy. Cần chữ to, nút to (tối thiểu 44px), một việc một màn.
- **Web admin:** Quản trị quán và Quản trị cấp cao ngồi máy tính (đôi khi điện thoại) để quản lý Người dùng, Danh mục, Nhật ký, nhiều Chi nhánh. Cần đọc nhanh bảng, ít bấm.

## Tính cách

Ấm, gọn, thân thiện như sổ tay của quán; không "công nghệ", không lạnh. Chủ đề mặc định **Hồng nơ** (màu và nơ là dấu nhận diện của quán), đổi được sang **Xanh trắng** trên từng máy.

Dial: ENERGY 1 / RHYTHM 1 / MOTION 1 (công cụ làm việc hằng ngày: yên, đều, chỉ chuyển cảnh ngắn có lý do). Riêng Số liệu và AI đặt hàng: ENERGY 1 / RHYTHM 2 / MOTION 2, xem mục Trang số.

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

Be Vietnam Pro (400/500/600/700): thiết kế cho tiếng Việt, dấu không chồng nhau ở cỡ nhỏ. Tiêu đề trang 24/700, tiêu đề thẻ 18/700, chữ thường 16, nhãn đầu bảng 11/700 chữ hoa (chỉ ở đầu bảng, để tách khỏi dữ liệu); đầu bảng của trang số 12/700 chữ thường vì bấm được để sắp xếp.

## Hình khối

- Bo góc: 8 cho nút và ô nhập, 16 cho thẻ/bảng, 20 cho hộp xác nhận. Không bo tròn kiểu viên thuốc.
- Không đổ bóng; tách lớp bằng viền `line` và nền `surface` trên `bg`. Ngoại lệ duy nhất: Toast nổi đè lên nội dung (user chốt 14/12/2026) dùng một bóng mềm để tách khỏi danh sách bên dưới.
- Gọn chữ (user chốt 09/12/2026): đóng khung/hộp bằng nút X (`src/ui/CloseButton.tsx`), không dùng chữ "Đóng"; nút lưu chỉ ghi "Lưu"; không để ví dụ hay đoạn hướng dẫn trên màn. Cách dùng và cách gõ (1T+3, 2+95%, ngày 28/10) nằm trong bảng Hướng dẫn (`src/guide/`), mở bằng nút ? cạnh logo ở Tồn kho, tự mở mục lục lần đầu vào app trên máy. Phần dễ chỉ giới thiệu một trang; chỗ khó (gõ số/ngày, Kiểm kho, Lô, Đặt → Nhận → Thiếu, Đọc ảnh đơn, Thông tin món) có nhiều trang, mỗi trang một hoạt cảnh tự chạy lặp (gõ từng ký tự hoặc vòng sáng bấm nút), giảm chuyển động thì đứng yên. Chỗ nhiều bước (Kiểm kho, Ghi ngày cho Lô, Đặt hàng, Nhận hàng, Đọc ảnh đơn, Xuất ảnh, Ghi dùng) dùng clip quay màn hình thật thay hoạt cảnh (`assets/guide/*.mp4`, `expo-video`): quay trên Chi nhánh Quán Mẫu dữ liệu hư cấu, cắt khung 4:5 vùng thao tác, 720×900, không tiếng, ≤500 KB/clip, đóng gói trong app (xem được khi mất mạng); tự chạy lặp, giảm chuyển động thì đứng ở khung đầu và có nút Phát/Tạm dừng góc dưới phải khung. Bảng phủ kín màn nền `night` (Hồng nơ #2E1422 tím mận, Xanh trắng #0B1D31 xanh than; chữ trắng, `accent` trên nền này ≥3:1), rõ dần khi mở và mờ dần khi đóng; mỗi trang là khung minh họa dọc 4:5 nền `surface` có 4 góc viền màu `accent`, chú thích canh giữa bên dưới (cuộn khi dài), đáy là thanh trang gồm các vạch ngang bấm được + hình thoi ở trang đang xem, mũi tên hai bên, trang cuối nút Xong. Lật bằng vuốt ngang hoặc chạm nửa trái/phải khung; trang mới trượt vào từ phía lật (~40% bề ngang, 260 ms) và rõ dần. Nút quay lại Android: đang xem chủ đề thì về mục lục, ở mục lục thì đóng. Nút phụ ít dùng thành icon có `accessibilityLabel` (gửi tin Bàn giao ca = máy bay giấy; xem món lệch lần trước = đồng hồ, cạnh ô Tìm món) để không bấm nhầm và gọn hàng.
- Nút chính: nền `accentDeep`, chữ trắng. Nút phụ: viền `accentDeep`, chữ `accentDeep`. Nút nguy hiểm trong hộp xác nhận: nền đỏ.

## Web admin

- Khung: thanh bên trái (≥ 900px) gồm logo + "Quản trị" (hoặc "Quản trị cấp cao"), ô chọn Chi nhánh dạng menu (`src/ui/Menu.tsx`) cho Quản trị cấp cao hoặc tên quán cho Quản trị quán, danh sách trang có icon, Hệ thống (Quản trị cấp cao), Mở app tồn kho, tài khoản và Đăng xuất ở đáy; hẹp hơn thì thanh trên gồm ô chọn quán và hàng tab cuộn ngang. Mục đang chọn: nền `accentSoft` + chữ `accentDeep` đậm (không chỉ đổi màu).
- Bảng: đầu bảng nền `accentSoft`, dòng cách nhau bằng kẻ `line`; hẹp thì thành danh sách thẻ. Dòng bảng chỉ có dữ liệu + nút ba chấm (`src/ui/Menu.tsx`); thao tác nguy hiểm (Khóa, Hủy) nằm trong menu, chữ đỏ, có hộp xác nhận. Một thao tác duy nhất thì để nút thường. Nút thêm (Thêm người dùng, Tạo Chi nhánh) ở đầu trang, mở hộp nổi; không để form hiện sẵn. Bộ lọc gọn một hàng (ô tìm + bộ chọn dạng menu + nhóm nút ngày). Số liệu dùng `Segmented` và `Tabs` (`src/ui/Segmented.tsx`) thay cho `Choices`.
- Trang Tổng quan (Quản trị cấp cao, trang mở đầu): 4 ô số bấm để đổi danh sách bên dưới → thẻ từng quán, quán gấp nhất trước, bấm để chỉ xem quán đó → bảng chờ nhà cung cấp hoặc Lô hết hạn, cạnh cột "Hết hạn 7 ngày tới" (≥ 1200px, hẹp hơn thì xếp dưới).
- Mỗi màn có trạng thái đang tải (`Loading`), lỗi (nêu lý do + nút Thử lại), rỗng (nói vì sao rỗng).

## Trang số (Số liệu, So các quán, AI đặt hàng)

User chốt 29/12/2026 sau khi chê bản cũ: rối, bảng không nổi, nút 7/14/30 ngày to hơn cả số. Quy tắc dưới áp dụng cho mọi trang số làm sau này. Tổng quan có trước nên vẫn giữ 4 ô số và nút lọc `Choices`; nó chỉ dùng chung phần chuyển động lúc mở trang.

### Mỗi trang trả lời một câu hỏi

| Trang       | Câu hỏi                                               | Thứ nổi nhất              |
| ----------- | ----------------------------------------------------- | ------------------------- |
| Số liệu     | Món nào dùng nhiều, món nào đang đổi bất thường?      | Bảng món, cột "Mỗi ngày"  |
| So các quán | Cùng một món, quán nào dùng nhiều hơn?                | Quán cao nhất ở từng dòng |
| AI đặt hàng | Hôm nay đặt gì, bao nhiêu? Mai, ngày kia đoán ra sao? | Cột "Nên đặt"             |

Khác câu hỏi thì khác trang: AI đặt hàng tách khỏi Số liệu vì một bên là việc phải làm hôm nay, một bên là nhìn lại. AI đề xuất cho hôm nay, tính từ lần Kiểm kho gần nhất; mai và ngày kia xem bằng nút chọn ngày, ghi rõ là số đoán (user nhắc lại 30/12/2026); không có phần xem lại ngày cũ. Quán Mẫu không bao giờ vào Tổng quan hay So các quán.

### Bốn bậc nổi bật

| Bậc | Dùng cho                                 | Cỡ chữ             | Nền và màu                                                |
| --- | ---------------------------------------- | ------------------ | --------------------------------------------------------- |
| 1   | Đúng một số chính mỗi trang              | 44/700             | `ink`, đặt thẳng trên nền trang, không đóng khung         |
| 2   | Bảng chính và cột trả lời câu hỏi        | 18 đến 20/700      | bảng nền `surface`, đầu bảng `accentSoft` có kẻ `hubFrom` |
| 3   | Số phụ, chi tiết món đang chọn           | 22/700, tiêu đề 18 | khung viền `line`; bấm được thì mới có khung              |
| 4   | Nút lọc, đơn vị, lý do, cột phụ, ghi chú | 12 đến 14          | `muted`; nút lọc cao 32px, mục đang chọn nền `accentSoft` |

- Nút lọc không bao giờ dùng nền đậm `accentDeep`: màu đậm chỉ dành cho dữ liệu đang được chỉ vào và nút làm việc chính.
- Số bằng 0 hoặc không đổi thì mờ đi; đổi từ 20% trở lên mới in đậm. Không tô xanh/đỏ cho tăng giảm: dùng nhiều hơn chưa chắc là tốt hay xấu.
- Không cộng số khác đơn vị (bao + hộp + kg). Cần một con số cho cả Nhóm thì đếm số món.
- Vàng chỉ cho việc cần để ý (hết hàng, phải bỏ, cân nhắc), luôn kèm chữ.

### Chọn bảng hay biểu đồ

| Muốn biết                        | Dùng                                                                            |
| -------------------------------- | ------------------------------------------------------------------------------- |
| Nhiều món, mỗi món một số        | Bảng, xếp giảm dần, bấm đầu cột để xếp lại                                      |
| Hình dáng lên xuống của từng món | Cột nhỏ trong chính dòng đó (128×28), không trục, không số                      |
| Một món theo ngày                | Biểu đồ cột ở khung chi tiết, một màu nhạt, cột đang xem màu đậm                |
| Thói quen theo thứ               | Cột thấp có ghi số, chỉ hiện khi xem từ 14 ngày (7 ngày thì trùng biểu đồ trên) |
| So các quán                      | Bảng món × quán, dưới mỗi số có thanh ngang dài theo quán cao nhất của dòng     |
| Một tổng quan trọng              | Chữ số lớn, không vẽ                                                            |

Không dùng bánh, vành khuyên, đồng hồ đo, hai trục, hay mỗi món một màu. Hai biểu đồ cùng nói một điều thì bỏ một.

### Bố cục

- Thứ tự từ trên xuống: tên trang và nút lọc nhỏ cùng một hàng → số chính và 2 số phụ → tab Nhóm dạng chữ gạch chân → bảng. Bảng phải thấy được ngay, không cuộn, ở màn 1024×768.
- Từ 1200px: bảng bên trái, khung chi tiết 380px bên phải, bám theo khi cuộn. Hẹp hơn: chi tiết mở ngay dưới dòng vừa bấm, bấm lại để đóng.
- Dưới 900px: bỏ cột nhỏ theo ngày, giữ Món, Mỗi ngày, Thay đổi. Vùng chạm của nút lọc cao 44px dù khung nhìn thấy vẫn nhỏ.
- Dòng bảng cao 52px (có chỗ cho nhãn hết hàng; AI đặt hàng 56px vì có thêm dòng lý do), chữ số cùng bề ngang (`tabular-nums`), số căn phải để dễ so.

### Chuyển động (`src/ui/entrance.tsx`, `src/ui/Segmented.tsx`)

Mỗi chuyển động phải trả lời "cái gì vừa đổi". Chỉ dùng transform và opacity.

| Lúc                     | Chuyển động                                                                                                                                | Thời gian                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------- |
| Mở trang                | Từng khối trồi lên 10px và rõ dần, theo thứ tự đọc                                                                                         | 240 ms, cách nhau 40 ms, tối đa 8 bậc |
| Đổi số ngày             | Biểu đồ của món đang xem: cột có sẵn đổi chiều cao từ số cũ, ngày mới mọc từ đáy. Cột nhỏ trong bảng vẽ lại từ đáy. Số chính chạy từ số cũ | 400 ms                                |
| Chọn món khác           | Cột vẽ lại từ đáy (dữ liệu của món khác, không biến hình)                                                                                  | 400 ms                                |
| Bấm đầu cột             | Từng dòng trượt tới chỗ mới để mắt theo kịp; đang mở chi tiết dưới dòng thì đổi chỗ ngay                                                   | 280 ms                                |
| Bấm nút lọc, đổi tab    | Nền chọn hoặc gạch chân trượt sang mục mới                                                                                                 | 280 ms                                |
| Rê chuột hoặc focus cột | Đổi màu và số đọc ngay                                                                                                                     | tức thì                               |

Vào trang dùng đường cong (0, 0, 0.38, 0.9), đổi chỗ dùng (0.2, 0, 0.38, 0.9). Cả trang đứng yên trong khoảng 1 giây. Không có gì chạy lặp. Bật giảm chuyển động thì hiện thẳng kết quả.

### Trạng thái

Đang tải: `Loading`, tên trang và nút lọc vẫn đứng yên. Lỗi khi chưa có số: nêu lỗi và nút Thử lại. Lỗi khi tải lại: giữ số cũ và ghi "đang xem số cũ". Rỗng: nói cần Kiểm kho thêm bao nhiêu ngày. AI đặt hàng: hôm nay chưa Kiểm kho thì có dải vàng báo số có thể lệch.

### Nút AI ở màn Đặt hàng (app)

Nút tròn 52px chữ "AI" ở góc dưới phải, do user yêu cầu là bong bóng: đây là nút nổi duy nhất trong app, danh sách chừa 80px ở đáy để không che số. Bấm mở màn đề xuất dùng chung bảng với trang AI đặt hàng trên web, cuối màn có nút "Áp dụng tất cả N món" (chỉ ở tab Hôm nay; Mai và Kia chỉ xem). Áp dụng chỉ điền Đơn nháp, không đặt hàng; số người dùng đã gõ mà khác đề xuất thì hỏi trước khi thay.

### Người dùng bàn phím và trình đọc màn hình

Mỗi cột ngày là một nút, có tên đủ thứ, ngày, số, đơn vị; mỗi dòng bảng đọc đủ mức dùng, thay đổi, hết hàng. Màu cột nhạt của Hồng nơ (`hubFrom` trên trắng) dưới 3:1 nên con số luôn phải có dạng chữ, không để người xem đoán theo chiều cao cột.

### Nguồn đã đọc

- Thứ bậc, vị trí, giới hạn số chỉ số: [Carbon, Dashboards](https://carbondesignsystem.com/data-visualization/dashboards/).
- Độ dài và vị trí dễ so nhất, tránh bánh và đồng hồ đo: [NN/g, Dashboards](https://www.nngroup.com/articles/dashboards-preattentive/).
- Thứ tự cột, cột đầu là tên đọc được: [NN/g, Data Tables](https://www.nngroup.com/articles/data-tables/). Cỡ dòng, đầu bảng, mũi tên sắp xếp chỉ ở cột đang xếp: [Carbon, Data table](https://carbondesignsystem.com/components/data-table/usage/).
- Thời gian và đường cong: [Carbon, Motion](https://carbondesignsystem.com/elements/motion/overview/), [NN/g, Animation Duration](https://www.nngroup.com/articles/animation-duration/).
- Giữ dấu cho cùng một dữ liệu, không dùng lại cho dữ liệu khác, so le nhẹ: [Heer và Robertson 2007](https://idl.uw.edu/papers/animated-transitions).
- Vùng chạm tối thiểu 24px: [WCAG 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html).

Số căn phải, ngưỡng 20%, cỡ 44/18/12 và bề rộng 380px là lựa chọn của dự án, không phải của nguồn trên.

## Chuyển động

Màn mới: mờ dần + trượt nhẹ 180–220ms; giảm chuyển động thì chỉ mờ. Chuyển tab: các màn giữ lại xếp chồng, màn ẩn trong suốt và không nhận chạm (không dùng `display: none` trên điện thoại: bật lại bắt dựng bố cục cả màn, ~150 ms một khung). Nút bấm (`src/ui/Pressable.tsx`): nhấn thì mờ còn 72% và thu 2% (80 ms vào, 160 ms ra). Bảng nổi trên nền mờ: nền mờ dần, thẻ trượt lên 28px trong 220 ms; hộp xác nhận phóng từ 96% (`src/ui/SheetRise.tsx`). Bảng toàn màn (Sửa món, Bàn giao ca, Xuất ảnh) trượt lên từ dưới. Không có hiệu ứng lặp, trừ một ngoại lệ (user chốt 08/12/2026): Hub dạng quạt ngay trên nút Hub, các ô so le hai tầng có khoảng trống giữa nhau. Mở: dải nối chạy lần lượt từ Hub tới từng ô và rõ dần; đóng: dải rút ngược về Hub, ô mở sau thu trước, rồi nền tắt. Dải nối không vẽ đường liền mà là hạt sáng mờ chạy từ Hub ra (to nhỏ, nhanh chậm, lượn nhẹ khác nhau; Hồng nơ: trái tim nhỏ dựng đứng); thỉnh thoảng mỗi dải lóe một lần (Xanh trắng: tia điện mảnh, Hồng nơ: vệt sao lấp lánh). Hiệu ứng đứng yên chạy suốt lúc Hub mở, dừng khi đóng Hub hoặc app ra nền (user chốt 09/12/2026: tự dừng sau 20 giây làm hạt kẹt tại chỗ, nhìn như đơ); giảm chuyển động thì chỉ mờ, không chạy hạt. Nền sau Hub mờ nhẹ dạng kính (expo-blur, Android dưới 12 chỉ phủ mờ không nhòe); mọi ô chức năng cùng màu (`accentSoft` + icon `accentDeep`), nhãn không có khung, dùng quầng sáng màu `surface` quanh chữ để dễ đọc.

## Dấu nhận diện

Logo lục giác có dải hồng và chiếc nơ cạnh logo ở chủ đề Hồng nơ (màn đăng nhập, Menu). Nhãn vai trò dạng ô chữ nền `accentSoft` bo 6. Nhãn Beta (chỉ ô Mini game trong bảng Chức năng) đè lên góc ô, nền `accentDeep`, chữ `onAccent`, bo 6, để không làm ô cao thêm.

## Chủ đề game Pha Lẹ Kẻo Trễ

Game có chủ đề riêng, khác hẳn app (mọi màn game, không đổi theo Hồng nơ/Xanh trắng): kiểu kẹo ngọt của game di động nhưng trong và sạch, nền sáng, màu tươi vừa phải (bạc hà, vàng xoài, tím nho). Tên game là bảng hiệu treo trên quầy, chữ dày có viền và bóng nhiều lớp; font Baloo 2 cho tên game, nút to và điểm, chữ nhỏ vẫn Be Vietnam Pro. Nút thao tác cùng một kiểu (tròn to, biểu tượng + 1–2 chữ), màu theo loại: lấy xanh lá, bỏ đỏ, xem xám, dụng cụ vàng. Cảnh chơi là 3D, chữ và nút ở lớp 2D phủ trên. Chi tiết: `docs/specs/game-pha-che.md` §5.2b.
