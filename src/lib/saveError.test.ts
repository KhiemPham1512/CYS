import { describe, expect, it } from "vitest";
import { saveError } from "./saveError";

describe("saveError", () => {
  it("không có mã lỗi là mất mạng", () => {
    expect(saveError({ code: "" })).toBe("Không lưu được. Kiểm tra mạng.");
    expect(saveError({})).toBe("Không lưu được. Kiểm tra mạng.");
  });

  it("máy chủ từ chối thì không đổ cho mạng", () => {
    expect(saveError({ code: "42P17" })).toBe(
      "Máy chủ chưa lưu được. Thử lại, vẫn lỗi thì báo Quản trị."
    );
  });

  it("nói đúng việc đang làm", () => {
    expect(saveError({}, "gửi")).toBe("Không gửi được. Kiểm tra mạng.");
    expect(saveError({ code: "42P17" }, "xóa")).toBe(
      "Máy chủ chưa xóa được. Thử lại, vẫn lỗi thì báo Quản trị."
    );
  });
});
