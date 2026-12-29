import { describe, expect, it } from "vitest";
import { ADMIN_PAGES, adminPages, adminWebView } from "./adminWeb";

describe("adminPages", () => {
  it("chỉ Quản trị cấp cao có trang Tổng quan, đứng đầu", () => {
    expect(adminPages(true)[0].key).toBe("overview");
    expect(adminPages(false).map((p) => p.key)).not.toContain("overview");
  });
});

describe("adminWebView", () => {
  it("điện thoại: chạy như app, bất kể quyền và lựa chọn", () => {
    expect(adminWebView(false, true, null)).toBe("app");
    expect(adminWebView(false, true, "console")).toBe("app");
    expect(adminWebView(false, false, null)).toBe("app");
  });
  it("web + Quản trị chưa chọn: màn chọn Quản trị hay app tồn kho", () => {
    expect(adminWebView(true, true, null)).toBe("choose");
  });
  it("web + Quản trị đã chọn: vào đúng màn đã chọn", () => {
    expect(adminWebView(true, true, "console")).toBe("console");
    expect(adminWebView(true, true, "app")).toBe("app");
  });
  it("web + nhân viên: dùng app đầy đủ như điện thoại (iPhone qua Safari, Thêm vào màn hình chính)", () => {
    expect(adminWebView(true, false, null)).toBe("app");
    expect(adminWebView(true, false, "console")).toBe("app");
  });
});

describe("ADMIN_PAGES", () => {
  it("Quản trị quán có đúng 5 mục theo thứ tự, AI đặt hàng đứng riêng sau Số liệu, và không còn bulk", () => {
    expect(adminPages(false)).toEqual([
      { key: "audit", label: "Nhật ký", icon: "history" },
      { key: "usage", label: "Số liệu", icon: "chart" },
      { key: "suggest", label: "AI đặt hàng", icon: "cart" },
      { key: "users", label: "Người dùng", icon: "users" },
      { key: "catalog", label: "Danh mục", icon: "package" },
    ]);
    expect(ADMIN_PAGES.map((p) => p.key)).not.toContain("bulk");
  });
});
