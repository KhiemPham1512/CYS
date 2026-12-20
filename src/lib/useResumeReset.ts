import { useEffect, useState } from "react";
import { AppState, Platform, type AppStateStatus } from "react-native";

const RESET_AFTER_MS = 30 * 60_000;

// Theo dõi trạng thái app: ẩn (background) từ 30 phút rồi mở lại thì gọi onReset. Mốc tính từ lần ẩn đầu.
export function resumeWatcher(
  onReset: () => void,
  now: () => number = Date.now
): (state: AppStateStatus) => void {
  let hiddenAt: number | null = null;
  return (state) => {
    if (state === "background") hiddenAt ??= now();
    else if (state === "active") {
      if (hiddenAt !== null && now() - hiddenAt >= RESET_AFTER_MS) onReset();
      hiddenAt = null;
    }
  };
}

// Điện thoại: app chạy ngầm từ 30 phút thì khi mở lại tăng số này để dựng lại màn chính từ đầu
// (nạp dữ liệu mới, đăng ký realtime lại, bỏ vị trí cuộn/lựa chọn cũ). Web không dùng: tab ẩn lâu
// vẫn có thể đang dở biểu mẫu của Trang Quản trị.
export function useResumeReset(): number {
  const [resets, setResets] = useState(0);
  useEffect(() => {
    if (Platform.OS === "web") return;
    const sub = AppState.addEventListener(
      "change",
      resumeWatcher(() => setResets((n) => n + 1))
    );
    return () => sub.remove();
  }, []);
  return resets;
}
