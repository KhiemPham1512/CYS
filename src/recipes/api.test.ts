import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_TOPPING_LAYOUT } from "./ingredients";

// Mock ở ranh giới supabase: mỗi bảng trả kết quả đặt sẵn qua `results`.
type Res = { data: unknown; error: unknown };
const results: Record<string, Res> = {};
const calls: { table: string; method: string; args: unknown[] }[] = [];
const rpc = vi.fn();

function query(table: string) {
  const q: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order"]) {
    q[m] = (...args: unknown[]) => {
      calls.push({ table, method: m, args });
      return q;
    };
  }
  q.maybeSingle = () => Promise.resolve(results[table]);
  q.then = (ok: (r: Res) => unknown, fail: (e: unknown) => unknown) =>
    Promise.resolve(results[table]).then(ok, fail);
  return q;
}

vi.mock("../lib/supabase", () => ({
  supabase: { from: (t: string) => query(t), rpc },
}));

const { loadRecipes, loadToppingLayout, saveToppingLayout } =
  await import("./api");

const goodRow = {
  id: "r1",
  name: "Trà Thử",
  group_name: "Nhóm Thử",
  sort: 1,
  sizes: ["M", "L"],
  sugars: [100, 50],
  ices: ["binhthuong"],
  addons: true,
  steps: [{ kind: "cup" }],
  notes: [],
};

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  for (const k of Object.keys(results)) delete results[k];
  calls.length = 0;
  rpc.mockReset();
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("loadRecipes", () => {
  it("lấy món không ẩn theo nhóm/thứ tự và liều topping", async () => {
    results.recipes = { data: [goodRow], error: null };
    results.recipe_toppings = {
      data: [
        { item: "hat_e", amount: { n: 1, unit: "va" }, coat: true, grams: 45 },
        {
          item: "thach_q",
          amount: { n: 1.5, unit: "va" },
          coat: false,
          grams: null,
        },
      ],
      error: null,
    };
    const out = await loadRecipes();
    expect(out.recipes.map((r) => r.name)).toEqual(["Trà Thử"]);
    expect(out.recipes[0].group).toBe("Nhóm Thử");
    expect(out.toppingDoses).toEqual([
      { item: "hat_e", amount: { n: 1, unit: "va" }, coat: true, grams: 45 },
      { item: "thach_q", amount: { n: 1.5, unit: "va" } },
    ]);
    const rq = calls.filter((c) => c.table === "recipes");
    expect(rq).toContainEqual({
      table: "recipes",
      method: "eq",
      args: ["hidden", false],
    });
    expect(
      rq.filter((c) => c.method === "order").map((c) => c.args[0])
    ).toEqual(["sort"]);
    const tq = calls.filter((c) => c.table === "recipe_toppings");
    expect(tq).toContainEqual({
      table: "recipe_toppings",
      method: "select",
      args: ["item, amount, coat, grams"],
    });
  });

  it("món/liều hỏng thì bỏ qua và log id, không ném", async () => {
    results.recipes = {
      data: [goodRow, { ...goodRow, id: "hong", steps: "không phải mảng" }],
      error: null,
    };
    results.recipe_toppings = {
      data: [{ item: "khong_co_that", amount: { n: 1, unit: "va" } }],
      error: null,
    };
    const out = await loadRecipes();
    expect(out.recipes.map((r) => r.id)).toEqual(["r1"]);
    expect(out.toppingDoses).toEqual([]);
    expect(warn.mock.calls.flat().join(" ")).toContain("hong");
    expect(warn.mock.calls.flat().join(" ")).toContain("khong_co_that");
  });

  it("lỗi mạng thì ném câu chung tiếng Việt", async () => {
    results.recipes = { data: null, error: { message: "fetch failed" } };
    results.recipe_toppings = { data: [], error: null };
    await expect(loadRecipes()).rejects.toThrow("Không tải được Công thức");
  });

  it("không có dữ liệu thì trả mảng rỗng", async () => {
    results.recipes = { data: null, error: null };
    results.recipe_toppings = { data: null, error: null };
    expect(await loadRecipes()).toEqual({ recipes: [], toppingDoses: [] });
  });
});

describe("loadToppingLayout", () => {
  const custom = [...DEFAULT_TOPPING_LAYOUT].reverse();

  it("trả vị trí đã lưu của Chi nhánh", async () => {
    results.branch_settings = {
      data: { topping_layout: custom },
      error: null,
    };
    expect(await loadToppingLayout("b1")).toEqual(custom);
    expect(calls).toContainEqual({
      table: "branch_settings",
      method: "eq",
      args: ["branch_id", "b1"],
    });
  });

  it.each([
    ["null", null],
    ["thiếu khay", custom.slice(0, 8)],
    ["trùng khay", [...custom.slice(0, 8), custom[0]]],
    ["id lạ", [...custom.slice(0, 8), "khong_co_that"]],
    ["không phải khay topping", [...custom.slice(0, 8), "da"]],
  ])("%s → mặc định", async (_label, layout) => {
    results.branch_settings = { data: { topping_layout: layout }, error: null };
    expect(await loadToppingLayout("b1")).toEqual(DEFAULT_TOPPING_LAYOUT);
  });

  it("không có dòng → mặc định, và là bản sao (sửa không đổi hằng)", async () => {
    results.branch_settings = { data: null, error: null };
    const out = await loadToppingLayout("b1");
    expect(out).toEqual(DEFAULT_TOPPING_LAYOUT);
    expect(out).not.toBe(DEFAULT_TOPPING_LAYOUT);
  });

  it("lỗi mạng thì ném câu chung", async () => {
    results.branch_settings = { data: null, error: { message: "x" } };
    await expect(loadToppingLayout("b1")).rejects.toThrow(
      "Không tải được vị trí khay"
    );
  });
});

describe("saveToppingLayout", () => {
  const custom = [...DEFAULT_TOPPING_LAYOUT].reverse();

  it("gửi RPC với vị trí hợp lệ", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await saveToppingLayout("b1", custom);
    expect(rpc).toHaveBeenCalledWith("set_topping_layout", {
      p_branch: "b1",
      p_layout: custom,
    });
  });

  it.each([
    ["thiếu khay", custom.slice(0, 8)],
    ["trùng khay", [...custom.slice(0, 8), custom[0]]],
    ["không phải khay topping", [...custom.slice(0, 8), "da"]],
  ] as const)("%s → ném lỗi, không gửi", async (_label, layout) => {
    await expect(saveToppingLayout("b1", [...layout])).rejects.toThrow(
      "Vị trí khay không hợp lệ"
    );
    expect(rpc).not.toHaveBeenCalled();
  });

  it("máy chủ từ chối quyền → câu không có quyền", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "42501" } });
    await expect(saveToppingLayout("b1", custom)).rejects.toThrow(
      "không có quyền"
    );
  });

  it("lỗi khác → câu chung", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "08006" } });
    await expect(saveToppingLayout("b1", custom)).rejects.toThrow(
      "Không lưu được vị trí khay"
    );
  });
});
