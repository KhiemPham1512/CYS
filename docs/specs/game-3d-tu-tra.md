# Tủ trà + máy ép 3D (G15c lát 3, spec game-pha-che §5.2b)

Thay lớp 2D cũ (`TeaZone`) ở khu 2 (`ZONE_X[2] = 3.6`) bằng cảnh 3D theo quán thật (ảnh user gửi 22/12/2026): **tủ mát nằm** cao ngang hông, mặt trên là **2 cánh kính kéo**, bên trong là thùng inox đựng trà, mỗi thùng có sẵn ca đong nhựa. Bên phải tủ là quầy nhỏ: ly đang làm, ca trà, máy ép, bình nước lọc. Thiết kế chung (tọa độ, camera, chạm/vuốt): `docs/specs/game-3d-lat-dau.md`; mẫu cửa/món: `docs/specs/game-3d-tu-lanh.md`.

**Không có nhãn chữ** trên thùng (user chốt 22/12/2026, bỏ nhãn trắng + biển "Không đường" sau khi xem thử): nhận trà bằng màu nước + vị trí; chạm thùng thì tên hiện ~1 giây (`lift`) và tên đầy đủ ở đầu bảng chọn lượng.

## Bố cục (`src/brew/three/tea.ts`, TS thuần)

Nhìn từ trên xuống ("trong" = xa người đứng):

| Nửa              | Hàng trong                                                    | Hàng ngoài                                                |
| ---------------- | ------------------------------------------------------------- | --------------------------------------------------------- |
| Trái (cánh trái) | 2 thùng to: Hồng trà (có đường), Trà xanh hoa nhài (có đường) | 3 thùng nhỏ: Hồng trà, Trà xanh, Ô long (đều không đường) |
| Phải (cánh phải) | Xí muội, Vải thiều                                            | Ô long (có đường), Bí đao                                 |

- Tủ to hơn tủ thật (1.7 × 0.8 m, cao 0.88) vì khung Dễ chỉ ~390 × 209 px: thùng nhỏ ~35 px, vùng chạm cả ô ~40 × 42 px. Miệng thùng ngang nhau ở `y = 0.85`, dưới 2 ray kính (`glassY` 0.895 cánh trái, 0.925 cánh phải).
- Thùng nào lấy qua cánh nào: `TEA_DOORS` ở `engine/game.ts` (lõi dùng cho `doorFor`). Nước lọc để ngoài tủ, không cửa.
- Quầy phải (x 4.05 → 4.67): hàng sau máy ép + nước lọc, ly `(3.6 + 0.65, z 0.08)` (lùi vào trong vì ly sát mép trước bị phóng to khi nhìn từ trên), ca trà trước mặt ly (đặt bên phải ly thì sát mép khung, phối cảnh cắt mất nửa ca trên điện thoại). Hai cánh chung ray do lõi xử lý: action mở một cánh tủ trà tự khép cánh kia (`TEA_DOOR_PAIR` ở `engine/game.ts`). Ca trà hiện mực nước theo tổng ml đã đong (`pitcherFill`, ca 1 L), màu món đong sau cùng.

## Camera (`rig.ts`, `TEA_VIEW`)

Gần như nhìn thẳng xuống: camera `(3.5, 2.9, 0.9)` nhìn `(3.5, 0.95, 0.05)` (lệch trái `dx = -0.1` vì tủ rộng hơn quầy phải), khớp nửa bề ngang 1.26 (nửa bề cao 0.68 cho khung rất dẹt), fov tối thiểu 20.

## Cửa kéo (`pick.ts`)

- `PickTarget { kind: "teaDoor"; door: "cua_tu_tra_trai" | "cua_tu_tra_phai" }`. Hai cánh chung ray: mở cánh này thì cánh kia khép.
- Hai cánh đều đóng: chạm tấm kính nào là mở cánh đó. Đang có cánh mở (nó trượt chồng lên cánh kia): chạm vào chồng kính là **khép cánh đang mở** (`glassTapDoor` ở pick.ts; user 22/12 báo mở được mà không đóng được khi chỉ tay nắm nhận chạm). Muốn mở nửa kia thì chạm thêm lần nữa. Tay nắm cánh đang mở vẫn đóng được.
- Khó (`manualDoors`): action `door` qua lõi (khép cánh kia trước nếu đang mở), để mở lâu bị trừ như cửa khác; bảng chọn lượng có nút Đóng. Dễ/Vừa: mở cục bộ ở `Counter3D` (`toggle` + `shut`), tự đóng khi rời khu.
- Chạm thùng: bảng một món (`mon_<món>`, `door` = cánh của nửa đó); Khó cánh đóng thì tự mở (khép cánh kia); Dễ/Vừa `openLocal` + `shut`.
- Ca trà `{ kind: "pitcher" }` → `PitcherSheet` (khuấy ca, đổ vào ly); máy ép `{ kind: "sealer" }` → action `seal`.
