# Tủ lạnh đứng + tủ đông 3D (G15c lát 2, spec game-pha-che §5.2b)

> Từ G16 (`game-thao-tac-tay.md`) `ItemSheet`, `ZonePreview` và `PlaceholderZones` đã xóa; chạm món là lấy thẳng, không mở bảng.

Thay lớp 2D cũ (`ColdZone`) ở khu 0 (`ZONE_X[0] = -3.6`) bằng cảnh 3D: tủ lạnh đứng 2 cánh kính bản lề, tủ đông nằm nắp lật bên phải (gờ trước cho ly đứng). Chạm cửa/nắp để mở/đóng, chạm thẳng món trên kệ → món nhấc lên + tên hiện ~1 giây + mở `ItemSheet` một món (nhập lượng như cũ). Lõi `src/brew/engine/` KHÔNG đổi; mọi thao tác vẫn qua `dispatch(GameAction)`. Thiết kế chung (tọa độ, camera, chạm/vuốt): `docs/specs/game-3d-lat-dau.md`.

**Vì sao tủ rộng, thấp tầng:** vùng cảnh 3D nằm giữa dải khách và dải dưới; ở Dễ (thêm làn bong bóng) nó chỉ ~390 × 209 px, khung nằm ngang. Bản đầu (tủ hẹp 0.9 m, 4 tầng, camera chung với Bàn đá) cho mỗi món ~30 px, không chạm nổi bằng ngón tay. Bản này: tủ 1.5 m, 3 tầng × 5 ô, chân máy nén cao 0.5 nên 3 tầng kệ ngang tầm camera, camera riêng khớp cả bề ngang lẫn bề cao kệ → mỗi ô ~50 px (đo trên web 22/12/2026).

## Camera khu lạnh (`rig.ts`, `COLD_VIEW`)

Camera `(-3.6, 1.55, 2.0)` nhìn `(-3.6, 1.08, -0.3)`. Khớp nửa bề ngang 1.28 và nửa bề cao 0.64 tại điểm nhìn: `fov` dọc = max(fov từ bề ngang theo tỉ lệ khung, fov từ bề cao), kẹp [20, 80] (khu khác vẫn [40, 80], chỉ khớp bề ngang). `CameraRig` nội suy cả `fov` khi đổi khu. Quay lưng luôn dùng khung mặc định.

## Bố cục (`src/brew/three/cold.ts`, TS thuần, không import react/react-native/three)

Đơn vị ~mét, tọa độ thế giới.

- **Tủ lạnh đứng** `tu_lanh`: tâm `x = -4.0`, `z = -0.4`, rộng 1.5, sâu 0.6 (z ∈ [-0.7, -0.1]), cao 1.85. Chân máy nén cao 0.5 (lưới tản nhiệt phía trước), hộp đèn trên nóc từ 1.6 lên 1.85 (dải màu bạc hà). Lòng tủ x ∈ [-4.71, -3.29], z ∈ [-0.66, -0.12], trần trong `y = 1.6`. Ba kệ kính mỏng mặt trên ở `shelfY = [0.55, 0.9, 1.25]` (kệ 0 là đáy lòng tủ).
- **Hai cánh kính:** bản lề ở hai mép ngoài (`x = -4.75` và `x = -3.25`, `z = -0.1`), mỗi cánh 0.75 × 1.11 (y 0.52 → 1.63), dày 0.04, viền đặc + kính trong, tay nắm ở mép giữa. Mở = cánh trái xoay quanh y tới `-1.65` rad, cánh phải `+1.65` (quá 90° nhiều thì cánh phải chắn ly). Hai cánh chung một vùng chạm `{ kind: "door", station: "tu_lanh" }`.
- **Tủ đông (tủ nằm)** `tu_dong`: tâm `x = -2.875`, `z = -0.05`, rộng 0.65, sâu 1.0, cao 0.9 (= `COUNTER_Y`). Phía trước là **gờ đặc** sâu 0.3 (mặt màu mặt quầy), ly đang chọn đứng ở đây: `x = -3.6 + COLD_CUP_OFFSET_X (0.65) = -2.95`, `z = CUP_STAND_Z`. Lòng tủ phía sau gờ, đáy trong `y = 0.7` (cao để hộp kem lộ trên gờ khi camera nhìn gần ngang), vách 0.04. Nắp nhựa trong (opacity ~0.45) chỉ phủ phần lòng tủ, bản lề cạnh xa (`z = -0.55`), mở = xoay quanh trục x tới `-1.75` rad.

### Đồ trong tủ (đồ đựng theo quán thật, không nhãn chữ)

Mỗi món một ô: `{ item, station, shape, shelf, x, y, z, w, h, d, hit }`, `y` = mặt đáy món (đặt trên kệ), `x/z` = tâm, `hit` = **vùng chạm vô hình** (mesh `visible={false}`; raycast của three vẫn trúng) bằng cả ô kệ 0.28 × 0.33 × 0.3, to hơn món để chạm dễ; không chồng ô bên cạnh, không cao quá kệ trên. Trên một kệ: 5 ô ngang tâm `x = -4.0 + [-0.56, -0.28, 0, 0.28, 0.56]`, `z = -0.32` (gần mép trước). Ô giữa nằm sau chỗ hai cánh khép (mở cửa là thấy).

| Kệ           | Ô 0                          | Ô 1                  | Ô 2                    | Ô 3              | Ô 4                |
| ------------ | ---------------------------- | -------------------- | ---------------------- | ---------------- | ------------------ |
| 0 (`y 0.55`) | hat_sen `tray`               | mut_nho `tray`       | pudding_pho_mai `tray` | tep_cam `tray`   | khoai_mon `box`    |
| 1 (`y 0.9`)  | pudding_suong_sao `smallBox` | lat_chanh `smallBox` | sua_dac `can`          | cot_nho `bottle` | kem_cheese `steel` |
| 2 (`y 1.25`) | ca_phe `bigJug`              | sua_tuoi `handleJug` | chanh_day `jar`        | nuoc_cam `jar`   |                    |

Tủ đông: kem_vani `tub` tâm `(-2.875, 0.7, -0.2)`, vùng chạm 0.4 rộng, cao tới miệng tủ (0.2) để không lòi lên trên nắp đang đóng (lòi lên thì chạm trúng kem trước nắp).

Kích thước (w × h × d) và cách vẽ từng `shape`:

- `tray` 0.19 × 0.06 × 0.26: khay inox (`#8F9AA6`) + lớp nhân màu `INGREDIENT_COLOR[item]` ngay trên mặt khay (như khay Bàn đá).
- `box` 0.18 × 0.12 × 0.18 / `smallBox` 0.14 × 0.08 × 0.14: hộp nhựa trong (trắng, opacity ~0.5) chứa khối nhân màu, nắp màu sáng.
- `can` 0.1 × 0.1 × 0.1: lon trụ (r 0.05), thân màu nhãn kem `#F2E6C9` có dải màu nhân, mặt trên kim loại.
- `bottle` 0.09 × 0.24 × 0.09: chai trụ màu nhân + cổ + nắp.
- `jar` 0.14 × 0.26 × 0.14: bình nhựa trụ trong (r 0.07) + cột nước màu nhân bên trong cao ~0.2 + nắp.
- `handleJug` 0.19 × 0.28 × 0.13: bình nhựa có tay cầm (thân hộp bo, nước bên trong, tay cầm ở hông, nắp).
- `bigJug` 0.19 × 0.3 × 0.19: ca lớn 3,5 L trụ (r 0.095) trong, cà phê bên trong, quai bên hông, mỏ rót.
- `steel` 0.13 × 0.24 × 0.13: bình inox trụ (`#CFD6DE`, metalness ~0.6) + mỏ rót + quai.
- `tub` 0.2 × 0.12 × 0.2: hộp kem trụ (r 0.1) + nắp màu kem vani.

## Chạm (`src/brew/three/pick.ts`)

```ts
type PickTarget =
  | ...cũ
  | { kind: "door"; station: "tu_lanh" | "tu_dong" } // cửa tủ lạnh / nắp tủ đông
  | { kind: "item"; item: IngredientId };            // món trên kệ
type PickResult = {
  actions: GameAction[];
  panel?: Panel & { key: string };
  needTem?: true;
  toggle?: "tu_lanh" | "tu_dong"; // tự đóng (Dễ/Vừa): đổi trạng thái mở cục bộ của Counter3D
  lift?: IngredientId;            // món nhấc lên + tên hiện ~1 giây
};
isTargetOpen(t, state, panelKey?, localOpen?: ReadonlySet<string>): boolean
```

- `door`: cửa `STATION_DOORS[station]` (`cua_tu_lanh` / `cua_tu_dong`). Khó (`manualDoors`): `actions = [{ type: "door", door, open: !đangMở }]` (chạm lại cửa đang mở là đóng, spec §5.2b). Dễ/Vừa: `actions = []`, `toggle = station`. Không có `panel`.
- `item`: `station = INGREDIENTS[item].station`, `door = STATION_DOORS[station]`; Khó và cửa đang đóng → action mở cửa (như khay); luôn có `panel = { key: "mon_" + item, title: INGREDIENTS[item].name, items: [item], door }` và `lift = item`.
- `isTargetOpen` với `door`: Khó theo `state.openDoors`; Dễ/Vừa theo `localOpen.has(station)`. Với `item` luôn `false`. Các loại cũ giữ nguyên.
- Khi đóng, raycast trúng cửa/nắp trước (đồ ở trong) → chạm là mở. Vách/kệ không có `userData.pick` nên tia đi xuyên tới món phía sau (cách tìm đã có trong `PickBridge`).

## Nối vào `Counter3D.tsx`

- Chạm được ở khu 0 lẫn Bàn đá: `canTap = (zone === BENCH_ZONE || zone === COLD_ZONE) && !back && panel === null` (`COLD_ZONE = 0`, khai trong `rig.ts`).
- State `coldOpen: Set<"tu_lanh" | "tu_dong">` (cửa mở cục bộ ở Dễ/Vừa). Đổi khu hoặc quay lưng → đóng bảng (`setPanel(null)`) và xóa `coldOpen` (cửa tự đóng khi rời khu).
- `handlePick`: gửi `actions`, mở `panel`, `toggle` → bật/tắt station trong `coldOpen`, `lift` → state `lifted = { item, x, y }` (x, y = chỗ chạm `locationX/Y`) tự xóa sau 1 000 ms (hủy timer khi gỡ màn, chạm món khác thì đặt lại timer).
- Vẽ `<Cold3D isOpen={(t) => isTargetOpen(t, state, panel?.key, coldOpen)} lifted={lifted?.item} reduceMotion />` trong `Canvas`. Bỏ phủ `ColdZone` 2D ở khu 0 và bỏ import `ColdZone` (vẫn còn dùng ở `ZonePreview`). Bỏ khối giữ chỗ tủ lạnh khỏi `PlaceholderZones` (`IceBench3D.tsx`).
- Tên món: viên chữ 2D (`Text`, nền `GAME.ink`, chữ `GAME.surface`, `pointerEvents="none"`, `accessibilityLiveRegion="polite"`) ngang chỗ chạm, nhưng luôn ở dải trên (`top` ≤ 40) và vẽ trên bảng chọn, vì bảng chọn lượng mở cùng lúc chiếm nửa dưới vùng cảnh.
- Ly ở khu 0 lệch `COLD_CUP_OFFSET_X = 0.65` (khu 1 và 2 giữ 0.7).
- Dòng gợi ý (chưa có ly) ở khu lạnh nằm trên đầu vùng cảnh, khu khác vẫn ở đáy (kệ dưới cùng sát mép dưới).

## `Cold3D.tsx` (vẽ)

- Một nhóm cho cả khu: tủ lạnh (chân, hộp đèn, vách, kệ, 2 cánh), tủ đông (thân, gờ, nắp), đồ theo `coldLayout()`.
- Cửa/nắp nội suy góc bằng `THREE.MathUtils.damp` (λ = 10) trong `useFrame`, `reduceMotion` thì nhảy thẳng (như nắp khay Bàn đá).
- Món: nhóm tại `(x, y, z)` có `userData.pick = { kind: "item", item }` (tạo một lần, `useMemo`); `lifted === item` → nhấc `+0.08` theo y và `+0.06` về phía camera (z), nội suy như cửa, `reduceMotion` nhảy thẳng.
- Màu theo chủ đề game (`GAME`) và `INGREDIENT_COLOR`; vỏ tủ trắng xanh nhạt (`#EAF4F8`), viền `#CFD6DE`, lòng tủ `#F7FBFD`.
