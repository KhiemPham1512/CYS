// Clip quay màn hình Quán Mẫu (dữ liệu hư cấu), đóng gói trong app để xem được khi mất mạng.
// Tách khỏi topics.ts để test đọc topics không phải nạp file mp4.
export const GUIDE_VIDEOS = {
  count: require("../../assets/guide/count.mp4"),
  mfg: require("../../assets/guide/mfg.mp4"),
  order: require("../../assets/guide/order.mp4"),
  receive: require("../../assets/guide/receive.mp4"),
  "read-order": require("../../assets/guide/read-order.mp4"),
  export: require("../../assets/guide/export.mp4"),
  use: require("../../assets/guide/use.mp4"),
} as const;

export type GuideVideoKey = keyof typeof GUIDE_VIDEOS;
