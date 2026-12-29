# Game pha chế vẽ bằng 3D thật (three.js qua react-three-fiber + expo-gl)

Giao diện cũ của game pha chế vẽ bằng ảnh 2D phẳng; người dùng muốn làm lại thành 3D để giống quầy thật (cửa tủ mở bằng bản lề, chạm thẳng vào chai trên kệ, camera trượt dọc quầy). Quyết định: thế giới (tường, quầy, tủ, khách, ly) vẽ bằng `three` qua `@react-three/fiber/native` trên `expo-gl`, dùng chung một mã cho web và Android; mọi thứ cần đọc hoặc bấm (HUD, bong bóng lời khách, tem, thẻ công thức, nút thao tác) là lớp React Native 2D phủ trên cảnh. Lõi `src/brew/engine/` không đổi: chạm vào vật 3D vẫn đi qua `dispatch` như trước.

Đo bản thử `?brewdev=3d` ngày 21/12/2026: web 60 khung/giây, Xiaomi (Android 15) 61, vivo 1916 (Android 9, máy yếu nhất đang dùng) 60, ổn định qua 3 lần đo cách nhau khoảng 10 phút, không crash, ảnh khách hiện đúng.

## Considered Options

- **Giả 3D bằng Skia/SVG (2.5D):** chạy mọi máy, nhưng không có camera xoay thật, khó làm cửa bản lề và chạm vào đồ trên kệ; bản web phải tải WASM của Skia khoảng 2,9 MB. Bỏ, vì máy yếu nhất đã đạt 60 khung/giây với 3D thật.
- **three thuần trên `GLView.onContextCreate`:** cùng giới hạn của expo-gl, lại phải tự viết nạp texture, raycast chạm, dọn bộ nhớ. Bỏ.
- **react-native-wgpu (WebGPU):** cần Vulkan, máy Android 9 tầm thấp nhiều khả năng không đủ; nhánh native của r3f cho WebGPU còn ghi "chưa dùng được". Bỏ.
- **react-native-filament, Babylon React Native:** không có bản web, phải viết hai cảnh riêng. Bỏ.

## Consequences

- Chữ và nút không vẽ trong cảnh 3D: giữ được chữ nét, vùng chạm ≥ 48dp, đọc màn hình và test bằng Testing Library như các màn khác.
- Mọi APK có 3D cần `-keep class expo.modules.gl.** { *; }` trong `android/app/proguard-rules.pro` (thư mục `android/` gitignore, sửa tay; mất nếu dựng lại `android/`), nếu không R8 xóa constructor `GLView` và app crash lúc mở.
- `metro.config.js` trỏ `three` vào bản ESM (`three.module.js`), vì bản CJS gọi `process.emitWarning` mà React Native không có.
- expo-gl giải mã ảnh bằng stb_image, không đọc WebP: ảnh dùng làm texture phải đổi ra PNG trên máy (`expo-image-manipulator`) trước khi nạp.
- Trên native `Canvas` bỏ qua `dpr` và Android không có khử răng cưa MSAA: muốn hạ tải trên máy yếu phải bớt vật, bớt hiệu ứng hoặc thu nhỏ khung vẽ, không hạ được bằng `dpr`.
- Khử răng cưa trên Android làm ở hậu kỳ (FXAA, `src/brew/three/SmoothEdges.tsx`), web dùng MSAA sẵn có. expo-gl chưa hiện thực `renderbufferStorageMultisample`, và r3f gọi `endFrameEXP()` sau mỗi lần `gl.render`, nên lúc vẽ vào khung phụ phải tạm chặn lời gọi này. Máy dưới 45 khung/giây kéo dài, hoặc không vẽ được vào khung phụ HalfFloat, thì tự tắt FXAA tới khi mở lại game.
- Phản chiếu trên inox và nhựa dùng bản đồ môi trường PMREM sinh trong máy: chạy được trên expo-gl (Xiaomi). Bóng dưới vật là lưới phẳng có họa tiết mờ, không dùng bóng đổ thời gian thực; không dùng `transmission`.
- Họa tiết (gạch, vân inox, bóng) và hạt topping, đá viên sinh bằng mã để không thêm ảnh vào APK. Mỗi khay, mỗi lớp trong ly gộp hạt thành một lưới dùng màu theo đỉnh, để số lượt vẽ không tăng theo số hạt.
- Đồ trong quầy dựng bằng mã từ khối cơ bản (`src/brew/three/kit.ts`): mỗi vật gộp thành tối đa 3 lưới (đặc, inox, trong) dùng chung vật liệu và màu theo đỉnh, nên thêm chi tiết không tăng lượt vẽ. Mỗi khu dưới 60.000 đỉnh, có test chặn (`models.test.ts`). Hộp bo góc dùng hộp vát mép 24 đỉnh tự sinh (`softBox`), vì `RoundedBoxGeometry` tốn 324 đỉnh mỗi hộp; các khu ngoài khung hình gắn vào cảnh mỗi khung một khu (`OnePerFrame`) để vào game không phải chờ dựng hết.
- Bộ đệm độ sâu trên Android chỉ 16 bit: camera đặt gần 0.3, xa 30 để mặt sát nhau không nhấp nháy.
- Mô hình dùng `.glb` không nén: bộ giải nén Draco và meshopt cần Web Worker hoặc WASM, không chạy trên React Native.
- Gói app (APK và bản web) nặng thêm `three` và r3f.
- Nghiên cứu chi tiết: `docs/research/2026-12-21-cong-nghe-3d.md`.
