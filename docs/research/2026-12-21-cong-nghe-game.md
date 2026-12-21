# Công nghệ cho game pha chế (21/12/2026)

Câu hỏi: vẽ và phát âm thanh cho một game 2D chạm/giữ trong app Expo SDK 58 (RN 0.88, New Architecture), chạy cả APK Android (có máy yếu Android 9) lẫn web (react-native-web).

## Đồ họa

| Cách                                                                 | Ưu                                                                                      | Nhược                                                                                                                   |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `react-native-svg` (đã có) + `Animated` có sẵn của RN                | Không thêm thư viện; chạy web; transform/opacity chạy trên luồng native                 | Animated native driver không làm được thuộc tính bố cục (chiều cao) → mực nước dùng `scaleY`                            |
| + Reanimated 4 (`react-native-reanimated` + `react-native-worklets`) | Hoạt ảnh chạy trên luồng UI, mượt khi nhiều thứ chuyển động/kéo thả; Expo hỗ trợ cả web | Thêm 2 thư viện + plugin Babel; chỉ New Architecture; trên web chạy bằng JS nên kém hơn                                 |
| Skia (`@shopify/react-native-skia`)                                  | Vẽ GPU, hiệu ứng đẹp; Expo hỗ trợ web                                                   | Web phải tải CanvasKit WASM ~2,9 MB (gzip); APK thêm ~4 MB                                                              |
| Phaser trong WebView                                                 | Engine game đầy đủ                                                                      | Chỉ chạy qua WebView, không chung state với app; người dùng báo chậm trên Android WebView/máy yếu; web cần iframe riêng |

Kết luận: game kiểu chạm/giữ ở vài trạm với khoảng 10 vật chuyển động → SVG + Animated có sẵn là đủ; Reanimated là phương án dự phòng nếu đo thấy giật trên máy yếu.

## Âm thanh

- Tài liệu `expo-audio` (SDK 58/59) khuyên dùng **React Native Audio API** (`react-native-audio-api`, Software Mansion) khi có nhiều âm thanh chồng nhau như hiệu ứng game; `expo-audio` hợp với vài âm ngắn, mỗi âm một player dùng lại.
- `react-native-audio-api` cài đặt Web Audio API trên iOS/Android, trên web dùng Web Audio của trình duyệt (giới hạn ở phần cả hai nền tảng đều có) → một bộ code. Có `OscillatorNode` nên tạo được hiệu ứng bằng tổng hợp sóng lúc chạy, không cần file. Có mã native: cần bản dựng riêng (dự án đã tự dựng APK, không dùng Expo Go). Đã cài bản 1.0.2 bằng `npx expo install` (21/12/2026); plugin Expo mặc định xin quyền foreground service và chế độ chạy nền iOS → đã tắt trong `app.json` (game không phát khi ra nền).

## Nguồn

- [React Native Skia — Web](https://shopify.github.io/react-native-skia/docs/getting-started/web), [Expo SDK 58 — Skia](https://docs.expo.dev/versions/v58.0.0/sdk/skia/)
- [Reanimated — Getting started](https://docs.swmansion.com/react-native-reanimated/docs/fundamentals/getting-started), [Expo SDK 58 — Reanimated](https://docs.expo.dev/versions/v58.0.0/sdk/reanimated/), [Reanimated — Web support](https://docs.swmansion.com/react-native-reanimated/docs/guides/web-support)
- [The React Native game engine gap in 2026 (dev.to)](https://dev.to/grzott/the-react-native-game-engine-gap-in-2026-rnge-skia-phaser-in-webview-expo-gl-55hp), [Phaser forum — WebView lagging](https://phaser.discourse.group/t/phaser-with-webview-lagging/4669)
- [Expo SDK 58 — Audio](https://docs.expo.dev/versions/v58.0.0/sdk/audio/), [React Native Audio API — Getting started](https://docs.swmansion.com/react-native-audio-api/docs/fundamentals/getting-started), [OscillatorNode](https://docs.swmansion.com/react-native-audio-api/docs/sources/oscillator-node)
