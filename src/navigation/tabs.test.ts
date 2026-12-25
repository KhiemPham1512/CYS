import { describe, expect, it } from "vitest";
import { HUB_SECTIONS, MAIN_TABS } from "./tabs";

describe("thanh tab dưới", () => {
  it("năm mục theo thứ tự: Tồn kho (trang chủ), Ghi dùng, Hub, Danh mục, Menu", () => {
    expect(MAIN_TABS.map((t) => t.key)).toEqual([
      "stock",
      "use",
      "hub",
      "catalog",
      "menu",
    ]);
  });

  it("mỗi tab có nhãn để trình đọc màn hình đọc (không chỉ icon)", () => {
    for (const t of MAIN_TABS) expect(t.label.length).toBeGreaterThan(0);
  });
});

describe("Hub", () => {
  it("ba nhóm: Đơn hàng, Kho và Học, đủ 9 chức năng", () => {
    expect(HUB_SECTIONS.map((s) => s.title)).toEqual([
      "Đơn hàng",
      "Kho",
      "Học",
    ]);
    expect(HUB_SECTIONS[0].items.map((i) => i.key)).toEqual([
      "order",
      "receive",
      "owed",
      "readOrder",
    ]);
    expect(HUB_SECTIONS[1].items.map((i) => i.key)).toEqual([
      "count",
      "expiry",
      "export",
    ]);
    expect(HUB_SECTIONS[2].items.map((i) => i.key)).toEqual([
      "recipes",
      "game",
    ]);
  });

  it("Công thức (Sổ công thức) dùng được ngay, nằm cạnh Mini game", () => {
    const recipes = HUB_SECTIONS[2].items.find((i) => i.key === "recipes");
    expect(recipes).toEqual({ key: "recipes", label: "Công thức" });
  });

  it("chỉ Mini game mang nhãn Beta", () => {
    const game = HUB_SECTIONS[2].items.find((i) => i.key === "game");
    expect(game).toEqual({ key: "game", label: "Mini game", beta: true });
    const beta = HUB_SECTIONS.flatMap((s) => s.items).filter((i) => i.beta);
    expect(beta.map((i) => i.key)).toEqual(["game"]);
  });

  it("điện thoại không còn mục quản trị (Nhật ký, Người dùng, Sửa hàng loạt)", () => {
    const keys = [
      ...MAIN_TABS.map((t) => t.key),
      ...HUB_SECTIONS.flatMap((s) => s.items.map((i) => i.key)),
    ];
    for (const admin of ["audit", "users", "bulk"]) {
      expect(keys).not.toContain(admin);
    }
  });
});
