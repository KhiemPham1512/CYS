export const NET_ERROR = "Không lưu được. Kiểm tra mạng.";

export function saveError(error: { code?: string }): string {
  return error.code
    ? "Máy chủ chưa lưu được. Thử lại, vẫn lỗi thì báo Quản trị."
    : NET_ERROR;
}
