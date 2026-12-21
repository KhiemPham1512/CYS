import { describe, expect, it } from "vitest";
import { defaultOptions, groupRecipes, toggleAddon } from "./book";
import type { Recipe } from "./types";

const r = (id: string, name: string, group: string, sort: number): Recipe => ({
  id,
  name,
  group,
  sort,
  sizes: ["M", "L"],
  sugars: [100, 70, 50, 30, 0],
  ices: ["nhieu", "binhthuong", "it", "khong"],
  addons: true,
  steps: [{ kind: "cup" }],
  notes: [],
});

const LIST = [
  r("a", "Trà Mây", "Thuần trà", 2),
  r("b", "Sữa Đậu Gió", "Trà sữa", 1),
  r("c", "Trà Lá Ổi", "Thuần trà", 1),
];

describe("groupRecipes", () => {
  it("giữ thứ tự nhóm như dữ liệu, trong nhóm xếp theo sort", () => {
    expect(
      groupRecipes(LIST, "").map((g) => [g.title, g.data.map((x) => x.id)])
    ).toEqual([
      ["Thuần trà", ["c", "a"]],
      ["Trà sữa", ["b"]],
    ]);
  });

  it("tìm không dấu, không phân biệt hoa thường, theo tên món hoặc tên nhóm", () => {
    expect(groupRecipes(LIST, "la oi")[0].data.map((x) => x.id)).toEqual(["c"]);
    expect(groupRecipes(LIST, "TRA SUA").map((g) => g.title)).toEqual([
      "Trà sữa",
    ]);
  });

  it("không khớp món nào thì trả mảng rỗng", () => {
    expect(groupRecipes(LIST, "xyz")).toEqual([]);
  });
});

describe("defaultOptions", () => {
  it("món đủ lựa chọn: size M, 100% đường, đá bình thường, không topping", () => {
    expect(defaultOptions(LIST[0])).toEqual({
      size: "M",
      sugar: 100,
      ice: "binhthuong",
      addons: [],
    });
  });

  it("món hạn chế lựa chọn: lấy giá trị đầu tiên món có", () => {
    const only = {
      ...LIST[0],
      sizes: ["L" as const],
      sugars: [50 as const],
      ices: ["it" as const, "khong" as const],
    };
    expect(defaultOptions(only)).toEqual({
      size: "L",
      sugar: 50,
      ice: "it",
      addons: [],
    });
  });
});

describe("toggleAddon", () => {
  it("bấm lần đầu thêm vào cuối, bấm lại thì bỏ", () => {
    expect(toggleAddon(["hat_e"], "aiyu")).toEqual(["hat_e", "aiyu"]);
    expect(toggleAddon(["hat_e", "aiyu"], "hat_e")).toEqual(["aiyu"]);
  });
});
