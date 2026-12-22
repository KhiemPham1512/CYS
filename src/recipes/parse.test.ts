import { describe, expect, it } from "vitest";
import { FIXTURE_DOSES, FIXTURE_RECIPES } from "./fixtures";
import { parseRecipe, parseToppingDose } from "./parse";
import type { Recipe } from "./types";

/** Dòng bảng recipes như Supabase trả về (cột `group_name` thay cho `group`). */
function row(r: Recipe, patch: Record<string, unknown> = {}) {
  const { group, ...rest } = r;
  return { ...rest, group_name: group, ...patch };
}

const base = FIXTURE_RECIPES[1];

function errorsOf(patch: Record<string, unknown>) {
  const out = parseRecipe(row(base, patch));
  expect(out.recipe).toBeUndefined();
  return out.errors;
}

function stepErrors(steps: unknown[]) {
  return errorsOf({ steps: [{ kind: "cup" }, ...steps] });
}

describe("parseRecipe", () => {
  it("nhận mọi món mẫu, trả lại đúng như cũ", () => {
    for (const r of FIXTURE_RECIPES) {
      expect(parseRecipe(row(r))).toEqual({ recipe: r, errors: [] });
    }
  });

  it("notes null thành mảng rỗng, bỏ trường lạ của dòng và của bước", () => {
    const out = parseRecipe(
      row(base, {
        notes: null,
        hidden: false,
        updated_at: "x",
        steps: [{ kind: "cup", la: 1 }, { kind: "seal" }],
      })
    );
    expect(out.errors).toEqual([]);
    expect(out.recipe?.notes).toEqual([]);
    expect(out.recipe?.steps).toEqual([{ kind: "cup" }, { kind: "seal" }]);
    expect(out.recipe).not.toHaveProperty("hidden");
  });

  it("dòng không phải đối tượng", () => {
    expect(parseRecipe(null)).toEqual({ errors: ["dòng không hợp lệ"] });
    expect(parseRecipe("x").errors).toEqual(["dòng không hợp lệ"]);
  });

  it("kiểm các trường của món", () => {
    expect(errorsOf({ id: "" })).toContain("thiếu id");
    expect(errorsOf({ name: "  " })).toContain("thiếu tên món");
    expect(errorsOf({ group_name: 3 })).toContain("thiếu nhóm món");
    expect(errorsOf({ sort: "1" })).toContain("thứ tự không phải số");
    expect(errorsOf({ addons: "true" })).toContain("addons phải là đúng/sai");
    expect(errorsOf({ notes: ["a", 2] })).toContain(
      "ghi chú phải là danh sách chữ"
    );
  });

  it("kiểm size, độ đường, mức đá", () => {
    expect(errorsOf({ sizes: [] })).toContain("sizes rỗng");
    expect(errorsOf({ sizes: ["XL"] })).toContain("sizes lạ 'XL'");
    expect(errorsOf({ sizes: ["M", "M"] })).toContain("sizes trùng 'M'");
    expect(errorsOf({ sugars: [60] })).toContain("sugars lạ '60'");
    expect(errorsOf({ ices: "it" })).toContain("ices phải là danh sách");
    expect(errorsOf({ ices: ["vua"] })).toContain("ices lạ 'vua'");
  });

  it("bước: danh sách, bắt đầu bằng lấy ly, loại hợp lệ", () => {
    expect(errorsOf({ steps: {} })).toContain("steps phải là danh sách");
    expect(errorsOf({ steps: [] })).toContain("steps rỗng");
    expect(errorsOf({ steps: [{ kind: "seal" }] })).toContain(
      "bước 1: phải là lấy ly (cup)"
    );
    expect(stepErrors([null])).toContain("bước 2: không hợp lệ");
    expect(stepErrors([{ kind: "nau" }])).toContain("bước 2: loại lạ 'nau'");
  });

  it("bước: nguyên liệu và các trường phụ", () => {
    expect(
      stepErrors([
        { kind: "topping", item: "bot_la", amount: { n: 1, unit: "va" } },
      ])
    ).toContain("bước 2: nguyên liệu lạ 'bot_la'");
    expect(stepErrors([{ kind: "pour", amount: { full: true } }])).toContain(
      "bước 2: thiếu nguyên liệu"
    );
    expect(stepErrors([{ kind: "add" }])).toContain(
      "bước 2: thiếu nguyên liệu"
    );
    expect(stepErrors([{ kind: "topping", item: "hat_e" }])).toContain(
      "bước 2: thiếu lượng"
    );
    expect(stepErrors([{ kind: "ice" }])).toContain("bước 2: thiếu lượng");
    expect(stepErrors([{ kind: "stir", into: "noi" }])).toContain(
      "bước 2: đích lạ 'noi'"
    );
    expect(
      stepErrors([
        {
          kind: "topping",
          item: "hat_e",
          coat: 1,
          amount: { n: 1, unit: "va" },
        },
      ])
    ).toContain("bước 2: coat phải là đúng/sai");
    expect(stepErrors([{ kind: "lid" }])).toContain(
      "bước 2: loại nắp lạ 'undefined'"
    );
    expect(stepErrors([{ kind: "lid", lid: "tron" }])).toContain(
      "bước 2: loại nắp lạ 'tron'"
    );
    expect(stepErrors([{ kind: "seal", note: 5 }])).toContain(
      "bước 2: ghi chú phải là chữ"
    );
  });

  it("bước: lượng cố định", () => {
    const pour = (amount: unknown) => [
      { kind: "pour", item: "nuoc_loc", amount },
    ];
    expect(stepErrors(pour({ n: 2, unit: "x" }))).toContain(
      "bước 2: đơn vị lạ 'x'"
    );
    expect(stepErrors(pour({ n: 0, unit: "ml" }))).toContain(
      "bước 2: số lượng phải lớn hơn 0"
    );
    expect(stepErrors(pour({ n: "5", unit: "ml" }))).toContain(
      "bước 2: số lượng phải lớn hơn 0"
    );
    expect(stepErrors(pour({ mark: -1 }))).toContain(
      "bước 2: vạch phải lớn hơn 0"
    );
    expect(stepErrors(pour({ full: false }))).toContain(
      "bước 2: lượng không hợp lệ"
    );
    expect(stepErrors(pour({ n: 1, unit: "ml", mark: 3 }))).toContain(
      "bước 2: lượng không hợp lệ"
    );
    expect(stepErrors(pour(null))).toContain("bước 2: thiếu lượng");
    expect(stepErrors(pour([]))).toContain("bước 2: lượng không hợp lệ");
  });

  it("bước: bảng cases và điều kiện when", () => {
    const pour = (amount: unknown) => [
      { kind: "pour", item: "nuoc_loc", amount },
    ];
    expect(stepErrors(pour({ cases: [] }))).toContain("bước 2: cases rỗng");
    expect(stepErrors(pour({ cases: [{ amount: null }] }))).toContain(
      "bước 2, dòng 1: điều kiện không hợp lệ"
    );
    expect(
      stepErrors(pour({ cases: [{ when: {}, amount: { n: 1, unit: "kg" } }] }))
    ).toContain("bước 2, dòng 1: đơn vị lạ 'kg'");
    expect(
      stepErrors(pour({ cases: [{ when: { size: ["S"] }, amount: null }] }))
    ).toContain("bước 2, dòng 1: size lạ 'S'");
    expect(
      stepErrors(pour({ cases: [{ when: { sugar: [] }, amount: null }] }))
    ).toContain("bước 2, dòng 1: sugar rỗng");
    expect(
      stepErrors(pour({ cases: [{ when: { ice: "it" }, amount: null }] }))
    ).toContain("bước 2, dòng 1: ice phải là danh sách");
    expect(
      stepErrors(
        pour({ cases: [{ when: { addon: ["bot_la"] }, amount: null }] })
      )
    ).toContain("bước 2, dòng 1: addon lạ 'bot_la'");
    expect(
      stepErrors(pour({ cases: [{ when: { mua: ["he"] }, amount: null }] }))
    ).toContain("bước 2, dòng 1: điều kiện lạ 'mua'");
    expect(stepErrors([{ kind: "seal", when: { size: ["XL"] } }])).toContain(
      "bước 2: size lạ 'XL'"
    );
  });

  it("gom mọi lỗi một lượt", () => {
    const out = parseRecipe(row(base, { name: "", sizes: [], steps: [] }));
    expect(out.errors).toEqual(["thiếu tên món", "sizes rỗng", "steps rỗng"]);
  });
});

describe("parseToppingDose", () => {
  it("nhận liều mẫu, coat null thành không có", () => {
    for (const d of FIXTURE_DOSES) {
      expect(parseToppingDose({ ...d, sort: 1 })).toEqual({
        dose: d,
        errors: [],
      });
    }
    expect(
      parseToppingDose({
        item: "hat_e",
        amount: { n: 1, unit: "va" },
        coat: null,
      })
    ).toEqual({
      dose: { item: "hat_e", amount: { n: 1, unit: "va" } },
      errors: [],
    });
    expect(
      parseToppingDose({
        item: "pudding_suong_sao",
        amount: { n: 1, unit: "cai" },
      }).errors
    ).toEqual([]);
  });

  it("chỉ nhận topping có thật, lượng cố định hợp lệ", () => {
    expect(parseToppingDose(null).errors).toEqual(["dòng không hợp lệ"]);
    expect(
      parseToppingDose({ item: "bot_la", amount: { n: 1, unit: "va" } }).errors
    ).toContain("nguyên liệu lạ 'bot_la'");
    expect(
      parseToppingDose({ item: "sua_tuoi", amount: { n: 1, unit: "va" } })
        .errors
    ).toContain("'sua_tuoi' không phải topping");
    expect(
      parseToppingDose({ item: "hat_e", amount: { cases: [] } }).errors
    ).toContain("lượng không hợp lệ");
    expect(
      parseToppingDose({
        item: "hat_e",
        amount: { n: 1, unit: "va" },
        coat: "x",
      }).errors
    ).toContain("coat phải là đúng/sai");
    expect(
      parseToppingDose({
        item: "hat_e",
        amount: { n: 1, unit: "va" },
        coat: "x",
      }).dose
    ).toBeUndefined();
  });

  it("grams tùy chọn: số dương hợp lệ, null/undefined bỏ qua, sai báo lỗi", () => {
    expect(
      parseToppingDose({
        item: "hat_e",
        amount: { n: 1, unit: "va" },
        grams: 45,
      })
    ).toEqual({
      dose: { item: "hat_e", amount: { n: 1, unit: "va" }, grams: 45 },
      errors: [],
    });

    const withNull = parseToppingDose({
      item: "hat_e",
      amount: { n: 1, unit: "va" },
      grams: null,
    });
    expect(withNull).toEqual({
      dose: { item: "hat_e", amount: { n: 1, unit: "va" } },
      errors: [],
    });
    expect(withNull.dose).not.toHaveProperty("grams");

    const withoutGrams = parseToppingDose({
      item: "hat_e",
      amount: { n: 1, unit: "va" },
      grams: undefined,
    });
    expect(withoutGrams.errors).toEqual([]);
    expect(withoutGrams.dose).not.toHaveProperty("grams");

    for (const bad of [0, -10, "45", Number.NaN, Number.POSITIVE_INFINITY]) {
      const out = parseToppingDose({
        item: "hat_e",
        amount: { n: 1, unit: "va" },
        grams: bad,
      });
      expect(out.errors).toContain("grams phải là số dương");
      expect(out.dose).toBeUndefined();
    }
  });
});
