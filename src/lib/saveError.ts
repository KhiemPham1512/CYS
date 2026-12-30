export const NET_ERROR = "Không lưu được. Kiểm tra mạng.";

export function saveError(
  error: { code?: string },
  verb: "lưu" | "gửi" | "xóa" = "lưu"
): string {
  return error.code
    ? `Máy chủ chưa ${verb} được. Thử lại, vẫn lỗi thì báo Quản trị.`
    : `Không ${verb} được. Kiểm tra mạng.`;
}
