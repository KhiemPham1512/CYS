// Rung máy khi sai (sự kiện "vibrate" của lõi), theo công tắc Rung trong Cài đặt của game.
// Quyền VIBRATE đã có sẵn trong AndroidManifest; web dùng navigator.vibrate nếu trình duyệt có.
import { Vibration } from "react-native";

let enabled = true;

export function setVibrateEnabled(on: boolean): void {
  enabled = on;
}

export function vibrate(ms = 60): void {
  if (enabled) Vibration.vibrate(ms);
}
