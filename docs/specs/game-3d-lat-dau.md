# Lát đầu 3D của màn chơi (G15c, spec game-pha-che §5.2b, ADR 0005)

Lát đầu: **Bàn đá vẽ 3D** + dải khách ghim trên + dải dưới 2D kiểu nút tròn + ly đang làm vẽ 3D + chủ đề màu/font game. Các khu chưa làm 3D (Tủ lạnh, Tủ trà, bàn trân châu) **tạm hiện giao diện 2D cũ** phủ lên cảnh khi camera tới đó (user chốt 21/12/2026), để chơi trọn ca và đo khung/giây trên máy thật. Lõi `src/brew/engine/` KHÔNG đổi; mọi thao tác vẫn qua `dispatch(GameAction)`.

## Tọa độ cảnh (đơn vị ~mét, trục y lên, camera nhìn về -z)

- Mặt quầy `y = 0.9`. Tâm khu theo x: `ZONE_X = [-3.6, 0, 3.6]` cho `ZONES = ["lanh", "da", "tra"]`, chỉ số mặc định `1` (Bàn đá, mở ca ở đây).
- Camera đứng `(x, 2.2, 1.5)`, nhìn `(x, 0.95, 0)` (nhìn chếch xuống để Bàn đá chiếm nhiều chiều cao màn dọc). `back = true` (vuốt lên ở Bàn đá, vuốt xuống để về; nút ↻ đã bỏ 22/12/2026): quay 180°, nhìn `(x, 0.85, 3.2)` nơi đặt bàn trân châu giữ chỗ.
- Khu Tủ lạnh và Tủ trà trong lát này chỉ là khối giữ chỗ đơn giản (tủ đứng, tủ trà), vì giao diện 2D cũ phủ lên.

## Bàn đá 3D (x = 0, `benchLayout()` trả vị trí, thuần TS để test)

- 9 khay topping lưới 3×3 ở giữa, ô 0.38, x ∈ [-0.6, 0.6], z ∈ [-0.35, 0.35], **chìm** trong lòng bàn (miệng khay ngang mặt quầy, thân sâu 0.12 xuống dưới). Ô `i` → hàng `floor(i/3)` (0 là xa camera), cột `i % 3` (0 là trái) — khớp thứ tự `toppingLayout` của bản 2D. Lòng khay màu `INGREDIENT_COLOR[layout[i]]` (`src/brew/art/palette.ts`). Mỗi khay có nắp mỏng, bản lề ở cạnh xa: mở = xoay quanh trục x tới -1.9 rad (nội suy mượt, giảm chuyển động thì nhảy thẳng).
- Trái `x = -1.05`: ngăn sốt nằm ở **mặt quầy** (thân quầy khuất khỏi khung camera); mở = nắp inox lật sang trái và các chai (`itemsAt("ngan_sot")`) trồi lên `+0.18` từ trong hộc.
- Phải `x = 1.05`: tủ đá có nắp lật bản lề; mở thì thấy đá (vài khối trắng trong) trong thùng.
- Ngăn trên (kệ `y = 1.35`, `z = -0.55`, x từ -1.2 tới 1.2): chồng ly M (`x = -0.98`) và chồng ly L (`x = -0.62`, cao hơn) trên khay gỗ, 14 và 9 ly lồng nhau, đỉnh chồng không vượt khung hình (test ở `cupPlace.test.ts`). Khay: lớp topping nằm trên mặt thân khay, nắp inox có nhãn hình miếng topping (G17-10); chai sốt socola `x = 0.2`. `glowSize` (size của tem đang chọn) → chồng ly đó sáng (emissive).
- Ly đang chọn (`Cup3D`) đứng trên kệ, bên phải chồng ly (`cupSpot`); sang khu khác thì đứng ở mặt quầy khu đó. Lớp trong ly từ `cupLayers(cup)` (`src/brew/art/cupLayers.ts`): topping dưới đáy, các lớp nước từ đáy lên, đá tới vạch, phần thêm, nắp; `sealed` có màng trên miệng. Cỡ ly ở `CUP_SIZE` (`bench.ts`), dùng chung cho chồng ly và ly đang pha: M cao 0.31, L cao 0.38 (G17-10); chỗ đứng và tỉ lệ từng khu ở `cupPlace.ts`; chiều cao lớp = `ml / fullMl` × chiều cao ly.

## Chạm và vuốt (không dùng sự kiện của r3f)

- `Canvas` không nhận chạm. Phía trên nó là một `View` trong suốt phủ kín (**CaptureView**), phía trên nữa là các lớp 2D (bảng chọn, thẻ công thức, khu 2D cũ).
- Vuốt: `View` ngoài cùng dùng `PanResponder` với `onMoveShouldSetPanResponderCapture` = `isSwipe(dx, dy)` và không có bảng chọn đang mở; `onPanResponderTerminationRequest` trả `false`; thả tay → `onZone(nextZone(zone, dx))`. Vì bắt ở pha capture nên vuốt được cả trên khu 2D cũ.
- Chạm chọn vật: CaptureView `onStartShouldSetResponder` = đang ở Bàn đá, không quay lưng, không có bảng mở; `onResponderGrant` ghi `pageX/pageY`; `onResponderRelease` nếu `isTap(dx, dy)` → raycast tại `locationX/locationY`. Bị cướp quyền (vuốt) thì không chạm.
- Raycast: một component trong `Canvas` dùng `useThree` đưa ra hàm `pickAt(x, y)`: đổi sang NDC theo `size`, `raycaster.setFromCamera`, `intersectObjects(scene.children, true)`, đi ngược `parent` tới object có `userData.pick` (một `PickTarget`).
- Ngưỡng (`rig.ts`): `isTap` khi |dx| ≤ 10 và |dy| ≤ 10; `isSwipe` khi |dx| ≥ 16 và |dx| ≥ 1.5·|dy|; `nextZone(i, dx)`: dx < 0 → i + 1, dx > 0 → i − 1, kẹp trong [0, 2].

## PickTarget → thao tác (`pick.ts`, thuần TS, test được)

```ts
type PickTarget =
  | { kind: "tray"; index: number }
  | { kind: "station"; station: "ngan_sot" | "thung_da" }
  | { kind: "cupStack"; size: Size }
  | { kind: "socola" };
type PickResult = { actions: GameAction[]; panel?: Panel & { key: string }; needTem?: true };
pickAction(t, state, toppingLayout, temOrderId?): PickResult
isTargetOpen(t, state, panelKey?): boolean  // vẽ nắp/cửa mở
```

> Từ G16 (`game-thao-tac-tay.md`) không còn bảng chọn lượng: `PickResult` bỏ `panel`, `ItemSheet` và `DoorControl` đã xóa. Các dòng dưới đây nhắc tới chúng chỉ còn giá trị lịch sử.

- `tray i`: cửa `nap_khay_${i}`; Khó (`manualDoors`) và cửa đang đóng → `actions = [{ type: "door", door, open: true }]`; luôn có `panel = { key: "khay" + i, title: INGREDIENTS[layout[i]].name, items: slotItems(layout[i]), door }`.
- `station`: cửa `STATION_DOORS[station]`, tên "Ngăn sốt" / "Ngăn đá", `items: itemsAt(station)`, luật cửa như trên, `key = station`.
- `socola`: `panel = { key: "socola", title: INGREDIENTS.sot_socola.name, items: ["sot_socola"] }`, không cửa.
- `cupStack size`: có `temOrderId` → `[{ type: "takeCup", size, orderId: temOrderId }]`; không có → `{ actions: [], needTem: true }` (lớp 2D hiện câu nhỏ "Chọn tem trước" ~1,5 giây).
- `isTargetOpen`: `manualDoors` → `isOpen(state, door)` (`zones/DoorControl.tsx`); không thì `panelKey === key`. `cupStack`, `socola` luôn `false`.
- Bảng chọn lượng: dùng lại `ItemSheet` (`zones/ItemSheet.tsx`) y như bản 2D.

## Camera (`rig.ts`)

`cameraFor(aspect, zone, back)` → `{ position, lookAt, fov }`: fov dọc đủ để Bàn đá lọt bề ngang (2.6 + chừa mép trước quầy): `hfov = 2·atan(1.5 / dist)`, `fov = 2·atan(tan(hfov/2) / aspect)` đổi ra độ, kẹp [40, 80]; `dist` = khoảng cách camera → điểm nhìn. `CameraRig` trong `useFrame` nội suy `THREE.MathUtils.damp` (lambda 6) tới đích; giảm chuyển động thì đặt thẳng.

## Dụng cụ (`tools.ts`)

`TOOLS` (Khuấy/Lắc/Dầm đã chuyển sang bong bóng, xem `game-thao-tac-tay.md`): Nắp bằng (`{type:"lid",lid:"bang"}`), Nắp cheese (`{type:"lid",lid:"cheese"}`), Tấm lót (`quickAdd(state,"tam_lot")`), Hộp riêng (`quickAdd(state,"hop_topping")`). `toolEnabled(state, id)`: có ly đang chọn **và** ly chưa ép; Tấm lót/Hộp riêng thêm điều kiện `quickAdd` trả action. `orderAlerts(state)`: id các khách `state === "ordering"` mà đơn chưa in tem (`labelPrinted === false`) → hiện chấm "!".

## Màu và font game (`gameTheme.ts`, đã kiểm tương phản WCAG)

`GAME = { bg: "#FFF7EC", surface: "#FFFFFF", ink: "#2B2340", muted: "#5E5674" (6.5:1 trên bg), line: "#EADFCF", mint: "#3FBFA0", mango: "#F5B82E", grape: "#8E6CD8" }`; màu nút theo loại `ACTION = { take: "#237A44", discard: "#D23F33", view: "#6F7480", tool: "#F2B01E" }`; chữ/biểu tượng trên nút: trắng (take/discard/view, ≥ 4.6:1), `ink` trên tool (7.8:1). Font: `fontFamily.gameBold` / `fontFamily.gameSemi` (`src/ui/motion.ts`, Baloo 2 đã nạp ở `App.tsx`) cho điểm, giờ, chữ trên nút to; truyền `fontFamily` trong style của `Text` (`src/ui/Text.tsx` để style ghi đè font). Chữ nhỏ giữ Be Vietnam Pro.

## Lớp 2D

- `RoundButton`: tròn đường kính 56 (vùng chạm ≥ 48), biểu tượng SVG ở giữa, chữ 1–2 từ dưới nút (`GAME.ink`, cỡ 13, Baloo semi); `kind` quyết màu; `disabled` → mờ 0.4 + `accessibilityState.disabled`, không gọi hàm; `hold` → giữ `HOLD_MS` mới gọi (lấy cách làm của `zones/HoldButton.tsx`, có vòng tiến độ); luôn có `accessibilityLabel`.
- Biểu tượng SVG đơn giản (`react-native-svg`): khuấy, lắc, dầm, nắp bằng, nắp vòm, tấm lót, hộp, thùng rác, thẻ, tạm dừng, dụng cụ.
- `ToolsRing`: nút Dụng cụ (vàng) cố định góc dưới phải; chạm → bung 7 `RoundButton` thành vòng cung phía trên-trái nút, chạm ngoài hoặc chạm lại nút → thu; nút không làm được thì mờ.
- Dải dưới (sửa `CupTray` + `Hud`): hàng 1 tem chờ + máy in tem (giữ `LabelPrinterArt`); hàng 2 các ly đang làm (chạm chọn) + Đổ bỏ (đỏ); hàng 3 giờ + điểm (Baloo, điểm +/- như cũ), Thẻ (xám, Vừa/Khó trừ điểm như cũ), Tạm dừng (xám), Dụng cụ (vàng, góc phải). **Bỏ chồng ly khỏi dải dưới** (đã lên kệ 3D). Tem đang chọn nâng lên `PlayScreen` (`temOrderId` + `onPickTem`); một tem thì tự chọn như cũ. Chạm tem khi camera không ở Bàn đá → về Bàn đá.
- Dải khách (`CustomerRow`): thêm chấm "!" ~24dp nhấp nháy trên đầu khách trong `orderAlerts`, khách nhún nhẹ; giảm chuyển động thì đứng yên. Không thêm chữ. Sau lát đầu (22/12/2026): khách vẽ 3D trong dải (`three/customer/CustomerBand3D`, camera trực giao, 1 ô = bề rộng ô), bỏ bong bóng "Chạm để nhận đơn" trên mặt khách (đã có "!" và dòng nhắc dưới cảnh), Dễ có một làn bong bóng phía trên.
- `PlayScreen`: bỏ thanh tab + `ScrollView` phân trang; vùng giữa là `Counter3D`. Thẻ công thức Dễ có **dải riêng cố định** phía trên cảnh (nổi thì che kệ ly; đổi cao thì cảnh giật khung); thẻ xem Vừa/Khó nổi trên cảnh như cũ. Nền màn chơi màu `GAME.bg`.
- Bản xem thử `?brewdev=play` (`PlayPreview`) truyền `showFps` để hiện số khung/giây góc trên trái cảnh.

## Chưa làm ở lát này

Tủ lạnh/tủ đông 3D, Tủ trà 3D, bàn trân châu 3D, vòng đếm giờ trên cửa (Khó), tự giảm tải khi < 25 khung/giây, ảnh Hướng dẫn mới.
