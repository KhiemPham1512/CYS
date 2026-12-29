# Spec: Sổ công thức + game pha chế "Pha Lẹ Kẻo Trễ"

Chốt với user 21/12/2026 (grilling 4 vòng). Thuật ngữ: `GLOSSARY.md` (Công thức, Mini game). Quyết định lưu trữ: ADR 0004. Vẽ bằng 3D thật: ADR 0005. Công nghệ: `docs/research/2026-12-21-cong-nghe-game.md`. Repo công khai: file này và code không chứa tên thương hiệu hay số liệu Công thức thật; số liệu thật chỉ ở DB và `.local-artifacts/`.

> Cách nhập lượng, nút Khuấy/Lắc/Dầm (§5.2b, §5.3) đang được thay bằng thao tác tay: `docs/specs/game-thao-tac-tay.md`.

## 1. Mục tiêu

Nhân viên học thuộc Công thức pha chế của chuỗi: tra trong **Sổ công thức** và luyện trong game **Pha Lẹ Kẻo Trễ** (thay trò đánh boss ở mục Mini game). Một người chơi làm hết việc của cả ca (order, pha chế, múc trà, ép, giao); lõi game viết sao cho sau này chia vai cho nhiều người chơi.

## 2. Phạm vi

**Bản 1:** Sổ công thức (phát hành trước) và game: màn chờ, cài đặt, hướng dẫn, chơi một ca, kết quả, kỷ lục trên máy.

**Bản sau (không làm bây giờ):** tự nấu trân châu, tự châm thạch, tự châm trà, thử trà, lau dọn quầy, đá lót dưới khay tan phải thêm, nhãn giờ trên nắp khay hết giờ phải thay, hết topping phải lấy từ tủ lạnh bổ sung, nhiều người chơi, bảng xếp hạng chung, màn sửa Công thức trong app.

## 3. Dữ liệu Công thức

- Bảng Supabase dùng chung mọi Chi nhánh; Người dùng đang hoạt động (hoặc Quản trị cấp cao) đọc; chỉ Quản trị cấp cao ghi. Dạng JSON của bước: `src/recipes/types.ts`.
- Mỗi món: tên, nhóm, thứ tự, size có (M/L), độ đường có (một giá trị = cố định), mức đá có (thiếu "nhiều" = không cho nhiều đá), có nhận topping gọi thêm không, các bước theo thứ tự, ghi chú.
- Mỗi bước: loại (lấy ly + dán tem, topping, rót, đá, dầm, khuấy, đổ ca vào ly, thêm món rời, nắp, ép, lắc), nguyên liệu, lượng (số + đơn vị, tới vạch, đầy ly) cố định hoặc theo bảng điều kiện size/độ đường/mức đá/topping gọi thêm (dòng đầu khớp thắng, `null` = bỏ bước), đích (ly hoặc ca trà), điều kiện có bước.
- Độ đường = trộn trà có đường với trà không đường; nhiều đá/bình thường thì pha theo vạch ly, ít/không đá thì đong bằng ca trà (cả hai là bước `pour`, lượng khác đơn vị).
- Liều topping gọi thêm: bảng riêng (topping → lượng, có tráng ly không). Topping gọi thêm cho vào ngay sau bước lấy ly, trước sốt và đá. Thay đổi kèm theo (vd. giảm kem béo khi có topping X) ghi trong bước của món bằng điều kiện `addon`.
- Không có số mặc định trong code: lượng đá, trà của từng món đều ghi trong dữ liệu.
- Vị trí 9 khay topping: lưu theo Chi nhánh; Quản trị quán sửa; mặc định `DEFAULT_TOPPING_LAYOUT`.
- Nhập liệu: Claude chép từ tài liệu (ảnh scan) thành JSON + SQL chỉ để trên máy, dựng trang đối chiếu, user soát xong mới chạy lên DB.

## 4. Sổ công thức

- Mục "Công thức" trong bảng Chức năng (nhóm Học, cạnh Mini game); màn chờ của game có nút mở nhanh.
- Danh sách theo nhóm món, ô tìm kiếm (`src/ui/SearchInput.tsx`).
- Trang món: chọn Size / Độ đường / Mức đá (chỉ các lựa chọn món có), hiện các bước đánh số kèm hình nguyên liệu và đúng lượng cho lựa chọn đó; ghi chú của món ở cuối. Có thể chọn topping gọi thêm để xem bước thay đổi.
- Mọi vai trò xem được, cả web. Trạng thái đang tải / lỗi + Thử lại / rỗng theo `DESIGN.md`.
- Thẻ công thức trong game dùng cùng thành phần `RecipeSteps`.

## 5. Game

### 5.1 Luồng màn

Màn chờ (tên game có hoạt ảnh, nhạc, chạm để bắt đầu: mở khóa âm thanh trên web) → chọn độ khó (Dễ / Vừa / Khó, nhớ lần trước) + nút Chơi, Hướng dẫn, Cài đặt, Công thức, kỷ lục từng độ khó → một ca → bảng kết quả (điểm, số ly đúng, lỗi, 1–3 sao, kỷ lục mới) → Chơi lại / Về màn chờ. App ra nền thì tạm dừng.

### 5.2 Màn chơi (màn dọc)

- Trên: hàng khách (khách 3D + bong bóng đơn + thanh kiên nhẫn). Giữa: quầy vuốt ngang 3 khu: **Tủ lạnh đứng + tủ đông** | **Bàn đá** (ngăn sốt nắp lật, 9 khay topping có nắp, ngăn đá, kệ trên) | **Tủ trà + máy ép** (tủ trà là tủ mát nằm, 2 cánh kính kéo trên mặt, 9 thùng inox đựng trà; nước lọc, ca trà, máy ép trên quầy nhỏ bên phải). Vuốt lên ở Bàn đá để quay lưng sang **bàn trân châu**, vuốt xuống để quay lại. Dưới cố định: chồng ly M/L (chai sốt socola để ngay trên), máy in tem, các ly đang làm (chọn một ly), nút thẻ công thức, nút Đổ bỏ, đồng hồ ca, điểm.
- Một người làm: (1) chạm khách hoặc bong bóng → bill tự xác nhận, tem in ra; (2) chạm tem → lấy ly đúng size, dán tem (sai size bị trừ); (3) làm từng bước ở các khu theo thứ tự Công thức, ly đang chọn nhận nguyên liệu; có ca trà làm vật chứa trung gian; (4) khuấy, lắc, dầm: bấm bong bóng khi tới bước; nắp, kem, tấm lót, băng keo: chạm; (5) chạm máy ép, rồi chạm khách để giao (đóng bịch tự động).

### 5.2b Giao diện 3D (làm lại, chốt với user 21/12/2026; thay phần vẽ của 5.2, luồng thao tác giữ nguyên)

- **Cảnh 3D** (three.js qua react-three-fiber + expo-gl, xem `docs/research/2026-12-21-cong-nghe-3d.md`): góc nhìn người pha chế đứng trong quầy, camera nâng cao một chút. **Vuốt ngang** để camera trượt dọc quầy, không có thanh tab hay mũi tên (dạy trong Hướng dẫn). Thứ tự: Tủ lạnh đứng + tủ đông nằm (nắp lật) | **Bàn đá** (mở ca ở đây) | Tủ trà (tủ mát nằm cửa kính kéo) + máy ép. **Vuốt lên** ở Bàn đá quay 180° ra bàn trân châu, **vuốt xuống** quay lại (bỏ nút ↻, user chốt 22/12/2026; trình đọc màn hình dùng thao tác tùy chỉnh "Quay"). Chạm (ngón di chuyển ít) là chọn vật, kéo xa là vuốt.
- **Lớp 2D phủ trên** cho mọi thứ cần đọc/bấm: dải khách **ghim ở trên** (không trượt theo camera; bên trong là một cảnh 3D nhỏ riêng: khách low-poly đứng sau quầy gọi món, user chốt 22/12/2026), bong bóng, tem, thẻ công thức, nút, giờ, điểm.
- Không có nhãn tên khu/trạm (vẫn có nhãn cho trình đọc màn hình). Ngoại lệ: **bình trà có nhãn ngắn chữ to in trên thân bình**, màu nước theo loại trà.
- Nhắc nhận đơn: chấm "!" nhỏ nhấp nháy trên đầu khách + khách nhún, không chữ (ca đầu ở Dễ có chữ nhỏ một lần).
- **Tủ lạnh/tủ đông:** cửa mở thật theo bản lề, chạm thẳng vào đồ 3D trên kệ; chạm thì món nhấc lên và tên hiện cạnh ~1 giây. Đồ đựng vẽ theo quán thật (video 29/12/2026): khay inox (hạt sen, mứt nho, pudding phô mai, tép cam); ly có nắp (khoai môn nghiền); chồng hũ (pudding sương sáo); hũ nắp vàng (lát chanh); ca nhựa vạch chia (cà phê); bình có quai (sữa tươi); chai vuông có vòi (sữa đặc, nước cốt chanh dây, nước ép cam); chai (cốt nho); bình inox (kem cheese); hộp kem (kem vani, tủ đông).
- **Bàn đá:** 9 khay topping to, ở giữa, chìm trong lòng bàn, có nắp inox dán nhãn hình miếng topping (không chữ, không thấy bên trong khi đóng). Trái: ngăn sốt nắp lật sang trái (chạm → mở, chai nổi lên). Phải: cửa tủ đá, mở ra múc đá ngay trong thùng. Ngăn trên, từ trái: chồng ly M/L, chỗ ly đang pha, chai socola. Chạm tem khi đang ở khu khác → camera tự về bàn đá, chồng ly đúng size sáng lên.
- **Nút Dụng cụ** cố định góc dưới phải, bung vòng nút to: Nắp bằng, Nắp cheese, Tấm lót, Hộp riêng; chưa làm được thì mờ. Chạm trực tiếp vật 3D: máy ép, ca trà (kéo vào ly để đổ).
- **Ly đang chọn** đứng 3D trước camera, đi theo camera, cùng dáng và cùng cỡ với ly trong chồng; bề rộng miệng ly trên màn bằng nhau ở mọi khu (lệch tối đa 3%, `cupPlace.ts`), thấy từng lớp dâng lên: ở Bàn đá đứng giữa kệ trên (giữa hai chồng ly và socola, ca trà, bình nước), ở khu khác đứng trên mặt quầy; bong bóng Khuấy/Lắc/Dầm nằm trên miệng ly, sát đỉnh khung thì sang bên phải ly; dải dưới có hình nhỏ các ly để đổi.
- **Dải dưới 2D:** máy in tem (chỗ cũ, vẽ có khối 3D) + tem, các ly đang làm, Đổ bỏ, thẻ công thức, giờ, điểm, tạm dừng; cùng một kiểu nút tròn to (biểu tượng + 1–2 chữ), màu theo loại (lấy xanh lá, bỏ đỏ, xem xám, dụng cụ vàng).
- **Nhập lượng:** làm bằng thao tác tay, không có bảng chọn (`game-thao-tac-tay.md`). Đồ rót (ca trà, ly, ca cà phê, bình kem cheese, bình sữa) có **vạch ml ghi số** (~100 ml một vạch); Dễ/Vừa thêm vạch đích màu, Khó chỉ vạch số. Bình nghiêng 3D khi rót.
- **Khó:** chạm lại cửa/nắp đang mở để đóng (cánh kéo tủ trà: chạm vào chồng kính nơi cánh đã trượt tới); tủ trà mở cánh này thì cánh kia tự khép (chung ray); mở lâu có vòng đếm giờ đổi màu trên cửa.
- **Hình thật hơn (29/12/2026):** dáng đồ và màu theo video quầy thật của người dùng (tường trắng trên dải xanh dương, sàn gạch vuông, quầy inox có hộc khoét thật, tủ lạnh một cánh kính, tủ đông nắp xám, máy ép màng có màn số, bàn trân châu inox với nồi ủ), không vẽ tên hay logo; bóng mờ dưới vật, inox và nhựa có phản chiếu, ly có viền miệng, nước chuyển màu ở chỗ giáp lớp, topping có hạt, đá là từng viên. Topping và đá trong ly vẽ cùng kiểu hạt với khay.
- **Máy yếu:** Android tự tắt khử răng cưa khi dưới 45 khung/giây kéo dài. Chưa làm mức giảm tải khi < 25 khung/giây (native không hạ được độ phân giải: giảm vật/vật liệu, tắt hiệu ứng).
- **Chủ đề riêng của game** (mọi màn game, không theo chủ đề hồng/xanh của app): kiểu kẹo ngọt game di động nhưng **trong, sạch** (nền sáng, màu tươi vừa phải: bạc hà, vàng xoài, tím nho), tên game là bảng hiệu treo trên quầy, chữ dày có viền + bóng nhiều lớp (lớp 2D), các chữ rơi xuống. Font **Baloo 2** (OFL, có tiếng Việt) cho tên game, nút to, điểm; chữ nhỏ giữ Be Vietnam Pro. Ô "Mini game" ở trang Chức năng hiện bảng tên game thu nhỏ.
- Hướng dẫn: cập nhật ảnh giao diện mới (vuốt ngang, vuốt lên/xuống để quay, Dụng cụ, "!" trên khách); không dạy trong ca.
- Thứ tự làm: lát đầu (Bàn đá + dải khách + dải dưới + ly 3D) → đo trên Xiaomi + vivo Android 9 → Tủ lạnh/tủ đông → Tủ trà → Bàn trân châu → Hướng dẫn. ADR 0005 viết sau khi đo trên vivo.

### 5.3 Độ khó (cùng thực đơn, đủ size, đủ lựa chọn đường/đá ở mọi độ khó)

|                                               | Dễ                            | Vừa                              | Khó                         |
| --------------------------------------------- | ----------------------------- | -------------------------------- | --------------------------- |
| Nhập lượng                                    | thao tác tay, vạch đích có số | thao tác tay, vạch đích không số | thao tác tay, chỉ vạch chia |
| Sai số                                        | rộng                          | vừa                              | hẹp                         |
| Thẻ công thức                                 | luôn hiện, bước kế sáng lên   | chạm để xem, trừ ít điểm         | chạm để xem, trừ nhiều điểm |
| Khách cùng lúc / ly song song                 | 1 / 1                         | 2–3 / 2                          | 3–5 / 3                     |
| Kiên nhẫn khách                               | 240 giây                      | 180 giây                         | 120 giây                    |
| Điểm cho 1 / 2 / 3 sao                        | 250 / 800 / 1300              | 375 / 1125 / 2000                | 480 / 1440 / 2640           |
| Cửa tủ, nắp khay                              | tự đóng                       | tự đóng                          | phải tự đóng, mở lâu bị trừ |
| Ca đặc biệt (vd. không đá → kem để hộp riêng) | không                         | không                            | có                          |
| Độ dài ca                                     | 8 phút                        | 10 phút                          | 12 phút                     |

Dễ/Vừa không ra mức đá phải dùng hộp riêng; các bước khác đổi theo đá/đường (vd. trà theo vạch hay theo ml) có ở mọi độ khó.

Con số cụ thể (sai số, kiên nhẫn, điểm) đặt ở `src/brew/engine/config.ts`, chỉnh sau khi chơi thử.

### 5.4 Đơn

Món rút từ bộ bài xáo (mọi món ra một lượt rồi mới lặp); size, độ đường, mức đá ngẫu nhiên trong lựa chọn món có; 0–2 topping gọi thêm theo tỉ lệ của độ khó (chỉ món nhận topping). Tem ghi tên món, size, đường, đá, topping thêm.

### 5.5 Chấm điểm

- Sai thứ tự hoặc sai nguyên liệu: trừ điểm, rung máy + rung hình, vẫn làm tiếp. Lượng trong sai số: đủ điểm; lệch vừa: trừ bớt; lệch nhiều: tính là sai.
- Đổ bỏ: làm lại ly, trừ nhẹ. Giao thiếu bước hoặc sai món: khách giận, trừ. Khách chờ quá kiên nhẫn: bỏ đi, trừ.
- Điểm mỗi ly = đúng quy trình + độ chính xác + thưởng nhanh. Khách đặc biệt boa gấp đôi.
- Kỷ lục theo độ khó lưu trên máy (AsyncStorage), không ghi lên máy chủ.

### 5.6 Nhân vật và thoại

- Khoảng 27 chó/mèo kiểu meme, **vẽ 3D low-poly** (thay ảnh thật tách nền, user chốt 22/12/2026 vì ảnh cắt không đều, nón lệch, tay emoji đè mặt): cùng một bộ khung (đầu, mõm, tai nhọn/cụp/dựng, áo, hai chân trước đặt trên quầy), mỗi khách khác màu lông, mảng lông, màu áo, đồ cầm (ví, tiền, điện thoại, chuối, micro, thẻ, cá), nón quán màu theo chủ đề; khách đặc biệt nhận ra nhờ phụ kiện (kính, kính râm, cà vạt, mũ len, nón quai thao, tim bay). Tâm trạng hiện ngay trên mặt: mắt (chấm, ^ ^, tròn to, > <), lông mày, miệng, má đỏ, nước mắt rơi, giọt mồ hôi; chuyển động: trồi lên khi tới, nhún khi chờ nhận đơn, rung khi giận, nghiêng đầu khi sốt ruột/ngơ ngác, nhảy rồi lặn khi nhận ly, quay lưng lặn khi bỏ đi; giảm chuyển động thì đứng yên. Dữ liệu tạo hình: `src/brew/three/customer/looks.ts`.
- Khoảng 6 khách đặc biệt (cứ ~15 khách có một): chó/mèo cosplay người nổi tiếng hoặc diễn lại tình huống câu nói nổi tiếng của họ, tên chơi chữ, câu nói lại theo cách khác; không mặt thật, không người dính bê bối/án, không chính trị gia, không câu xúc phạm.
- Thoại theo 6 tình huống (vào quán, gọi món có `{mon}`, chờ lâu, nhận đúng, nhận sai, bỏ đi), 2–3 câu mỗi tình huống, giọng đời thường, viết theo skill antislop-copywriting. Hiện bằng chữ trong bong bóng + tiếng kêu ngắn tổng hợp; không lồng tiếng.
- Thiếu ảnh hợp: gom danh sách, hỏi user một lần trước khi dùng Figma AI (tốn credit).

### 5.7 Âm thanh

- Hiệu ứng: ZzFX (MIT, chép hàm tạo mẫu kèm ghi chú giấy phép) tạo lúc chạy, phát qua `react-native-audio-api` (web: Web Audio của trình duyệt).
- Nhạc: tự sáng tác theo phong cách (không chép giai điệu bài có bản quyền), khoảng 8 bài: màn chờ (Jingle Bells, đã hết bản quyền), V-pop/rap sôi động, lofi, fantasy đồng quê / phương Đông / Nhật, synth-pop vũ trụ, đoạn kết ca. Viết nốt bằng script, phát bằng soundfont nhạc cụ thật (spessasynth_core + FluidR3/MuseScore General, MIT) thành file, nén bằng ffmpeg, đóng gói trong app. Mỗi lần nhạc đổi (vào game, bắt đầu ca, về màn chọn độ khó) lấy ngẫu nhiên một bài khác bài vừa phát, kể cả bài màn chờ (user chốt 25/12/2026); đoạn kết ca giữ cố định. Trong ca, hết bài thì sang bài khác chứ không lặp.

### 5.8 Cài đặt (nhớ trên máy)

Nhạc bật/tắt, âm thanh bật/tắt, âm lượng, rung bật/tắt. Quản trị quán: sửa vị trí 9 khay topping của Chi nhánh (lưới 3×3, chạm hai khay để đổi chỗ, lưu lên máy chủ; Nhân viên dùng theo, chỉ xem).

### 5.9 Hướng dẫn

10 trang theo bố cục bảng Hướng dẫn của app (`DESIGN.md`), 8 trang đầu minh họa bằng ảnh chụp từ game: mục tiêu, nhận đơn, đi quanh quầy, topping, trà, đong sốt, đá và kem, khuấy/đậy nắp/giao, độ khó, chấm điểm.

## 6. Kỹ thuật

- Vẽ: `react-native-svg` + `Animated` có sẵn; Reanimated chỉ khi đo thấy giật trên máy yếu (Android 9). Màn dọc.
- Lõi game: `src/brew/engine/` TS thuần, reducer xác định (seed), action tuần tự hóa được (để sau đồng bộ nhiều người chơi). Hợp đồng: `src/brew/engine/types.ts`.
- Công thức: `src/recipes/` (types, ingredients, parse, resolve, api, Sổ công thức).
- Không ghi gì lên máy chủ trừ vị trí khay topping. Không mạng thì không mở được (đúng quyết định 16/12/2026).
- Hiệu năng mục tiêu: chơi mượt trên máy Android 9 yếu; ảnh khách WebP ≤ ~80 KB; nhạc nén, tổng tài sản game giữ nhỏ.

## 7. Bảo mật (owasp-gate G1 rút gọn)

| Mối đe dọa                                                | Chặn                                                                | Test                                          |
| --------------------------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------- |
| Người chưa đăng nhập / không thuộc quán nào đọc Công thức | RLS select cần thành viên đang hoạt động hoặc Quản trị cấp cao      | SQL: anon, người không là thành viên → 0 dòng |
| Nhân viên / Quản trị quán sửa Công thức                   | chỉ Quản trị cấp cao insert/update/delete                           | SQL: bị chặn                                  |
| Tài khoản bị khóa vẫn đọc                                 | điều kiện thành viên loại tài khoản khóa                            | SQL                                           |
| Quản trị quán A sửa vị trí khay của quán B; Nhân viên sửa | policy `is_branch_admin(branch_id)`; kiểm danh sách 9 id hợp lệ     | SQL + Vitest                                  |
| JSON Công thức hỏng làm app lỗi                           | `parse.ts` kiểm ở ranh giới; món hỏng bị bỏ qua + log, không ghi gì | Vitest                                        |

## 8. Tiêu chí nghiệm thu

- Sổ công thức: mọi món của tài liệu có trong DB, user đã soát; chọn từng tổ hợp size/đường/đá ra đúng lượng như tài liệu.
- Game chơi hết ca ở cả 3 độ khó trên web và APK (Xiaomi, vivo Android 9): đơn đúng ràng buộc, chấm đúng các ca sai thứ tự/sai lượng/thiếu bước, khách bỏ đi, kỷ lục lưu lại.
- Âm thanh và nhạc phát được trên Android và web, tắt được; không quyền Android mới.
- Test: Vitest cho parse/resolve/engine; test SQL ca xấu cho bảng mới; tsc, Prettier; code-review 3 trục + owasp G3–G4 trước khi đẩy; G5 trước khi đăng APK.

## 9. Đã chốt với user (21/12/2026)

- Ly PP đầy ly: M 700 ml, L 1000 ml (`CUP_FULL_MARK`).
- Tên đúng: "Thạch Q", "Pudding phô mai".
- Topping gọi thêm: mọi món nhận, trừ nhóm cà phê.
- Chỗ đặt: sốt socola ngay trên chỗ để ly (kệ dụng cụ), lát chanh trong tủ lạnh, bánh vuông mini ở bàn trân châu.
