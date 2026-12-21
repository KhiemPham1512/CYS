import { describe, expect, it } from "vitest";
import { FIXTURE_DOSES, FIXTURE_RECIPES } from "./fixtures";
import {
  allowedOptions,
  describeOptions,
  describeStep,
  resolveRecipe,
} from "./resolve";
import type { DrinkOptions, Recipe } from "./types";

const byId = (id: string) => FIXTURE_RECIPES.find((r) => r.id === id)!;
const tra = byId("fx-tra-may");
const sua = byId("fx-sua-may");
const chanh = byId("fx-chanh-gio");
const kem = byId("fx-kem-may");

const opt = (o: Partial<DrinkOptions> = {}): DrinkOptions => ({
  size: "M",
  sugar: 100,
  ice: "binhthuong",
  addons: [],
  ...o,
});

describe("resolveRecipe", () => {
  it("chọn dòng cases đầu khớp theo size, độ đường, mức đá", () => {
    expect(resolveRecipe(tra, opt({ sugar: 50 }), [])).toEqual([
      { kind: "cup" },
      { kind: "ice", item: "da", amount: { mark: 550 } },
      { kind: "pour", item: "hong_tra_co", amount: { n: 320, unit: "ml" } },
      { kind: "pour", item: "hong_tra_khong", amount: { n: 320, unit: "ml" } },
      { kind: "seal" },
    ]);
    const l = resolveRecipe(tra, opt({ size: "L", ice: "nhieu" }), []);
    expect(l[1].amount).toEqual({ full: true });
    expect(l[2].amount).toEqual({ n: 480, unit: "ml" });
  });

  it("dòng amount null bỏ bước (không đá, 0% hoặc 100% đường)", () => {
    const kinds = (o: Partial<DrinkOptions>) =>
      resolveRecipe(tra, opt(o), []).map((s) => s.item ?? s.kind);
    expect(kinds({ sugar: 0, ice: "khong" })).toEqual([
      "cup",
      "hong_tra_khong",
      "seal",
    ]);
    expect(kinds({ sugar: 100 })).toEqual(["cup", "da", "hong_tra_co", "seal"]);
  });

  it("không dòng nào khớp thì bỏ bước", () => {
    const r: Recipe = {
      ...sua,
      steps: [
        { kind: "cup" },
        {
          kind: "pour",
          item: "nuoc_loc",
          amount: { cases: [{ when: { size: ["L"] }, amount: { mark: 1 } }] },
        },
      ],
    };
    expect(resolveRecipe(r, opt(), [])).toEqual([{ kind: "cup" }]);
  });

  it("bước có when chỉ có khi khớp: ít đá đong ca trà rồi đổ vào ly", () => {
    const it_ = resolveRecipe(chanh, opt({ size: "L", ice: "it" }), []);
    expect(it_.slice(-5)).toEqual([
      {
        kind: "pour",
        item: "tra_xanh_khong",
        into: "pitcher",
        amount: { n: 600, unit: "ml" },
      },
      { kind: "stir", into: "pitcher" },
      { kind: "transfer" },
      { kind: "seal" },
      { kind: "shake" },
    ]);
    const nhieu = resolveRecipe(chanh, opt({ size: "L", ice: "nhieu" }), []);
    expect(nhieu.filter((s) => s.kind === "transfer")).toEqual([]);
    expect(nhieu.find((s) => s.item === "tra_xanh_khong")).toEqual({
      kind: "pour",
      item: "tra_xanh_khong",
      amount: { full: true },
    });
  });

  it("chèn topping gọi thêm ngay sau bước lấy ly, đúng thứ tự, có liều và tráng ly", () => {
    const s = resolveRecipe(
      tra,
      opt({ addons: ["tc_duong_den", "hat_e"] }),
      FIXTURE_DOSES
    );
    expect(s.slice(0, 4)).toEqual([
      { kind: "cup" },
      {
        kind: "topping",
        item: "tc_duong_den",
        amount: { n: 1, unit: "va" },
        coat: true,
        addon: true,
      },
      {
        kind: "topping",
        item: "hat_e",
        amount: { n: 1, unit: "va" },
        addon: true,
      },
      { kind: "ice", item: "da", amount: { mark: 550 } },
    ]);
  });

  it("bỏ topping gọi thêm khi thiếu liều hoặc món không nhận topping", () => {
    expect(
      resolveRecipe(tra, opt({ addons: ["aiyu"] }), FIXTURE_DOSES)
    ).toEqual(resolveRecipe(tra, opt(), FIXTURE_DOSES));
    expect(
      resolveRecipe(sua, opt({ addons: ["hat_e"] }), FIXTURE_DOSES)
    ).toEqual(resolveRecipe(sua, opt(), FIXTURE_DOSES));
  });

  it("điều kiện addon trong cases đổi lượng theo topping gọi thêm", () => {
    const kemBeo = (o: Partial<DrinkOptions>) =>
      resolveRecipe(kem, opt(o), FIXTURE_DOSES).find(
        (s) => s.item === "kem_beo"
      )?.amount;
    expect(kemBeo({ addons: ["tc_duong_den"] })).toEqual({ n: 20, unit: "cc" });
    expect(kemBeo({ addons: ["hat_e"] })).toEqual({ n: 30, unit: "cc" });
    expect(kemBeo({ size: "L", addons: ["hat_e", "tc_duong_den"] })).toEqual({
      n: 30,
      unit: "cc",
    });
    expect(kemBeo({ size: "L" })).toEqual({ n: 40, unit: "cc" });
  });

  it("giữ nắp, ghi chú của bước; không đổi món gốc", () => {
    const before = JSON.stringify(kem);
    const s = resolveRecipe(kem, opt({ ice: "khong" }), FIXTURE_DOSES);
    expect(s.find((x) => x.item === "hop_topping")?.note).toBe(
      "Kem vani để trong hộp riêng."
    );
    expect(s.find((x) => x.item === "kem_vani")).toBeUndefined();
    expect(s.at(-1)).toEqual({ kind: "lid", lid: "cheese" });
    expect(JSON.stringify(kem)).toBe(before);
  });
});

describe("allowedOptions", () => {
  it("trả đúng lựa chọn của món", () => {
    expect(allowedOptions(chanh)).toEqual({
      sizes: ["L"],
      sugars: [100, 70, 50, 30, 0],
      ices: ["nhieu", "binhthuong", "it"],
    });
  });
});

describe("describeStep", () => {
  const o = opt();
  it.each([
    [{ kind: "cup" }, "Lấy ly size M, dán tem"],
    [
      { kind: "topping", item: "hat_e", amount: { n: 2, unit: "va" } },
      "Múc 2 vá Hạt é",
    ],
    [
      {
        kind: "topping",
        item: "thach_q",
        amount: { n: 1.5, unit: "va" },
        addon: true,
      },
      "Múc 1,5 vá Thạch Q (gọi thêm)",
    ],
    [
      {
        kind: "topping",
        item: "pudding_suong_sao",
        amount: { n: 1, unit: "cai" },
      },
      "Cho 1 cái Pudding sương sáo",
    ],
    [
      {
        kind: "topping",
        item: "tc_duong_den",
        amount: { n: 1, unit: "va" },
        coat: true,
      },
      "Múc 1 vá Trân châu đường đen, tráng đều thành ly",
    ],
    [
      { kind: "pour", item: "hong_tra_co", amount: { mark: 500 } },
      "Rót Hồng trà (có đường) tới vạch 500",
    ],
    [
      { kind: "pour", item: "cot_chanh", amount: { n: 20, unit: "cc" } },
      "Đong 20 cc Nước cốt chanh",
    ],
    [
      {
        kind: "pour",
        item: "hong_tra_khong",
        into: "pitcher",
        amount: { n: 300, unit: "ml" },
      },
      "Đong 300 ml Hồng trà (không đường) vào ca trà",
    ],
    [
      { kind: "pour", item: "sua_tuoi", amount: { n: 150, unit: "ml" } },
      "Rót 150 ml Sữa tươi",
    ],
    [
      { kind: "pour", item: "olong_co", amount: { full: true } },
      "Rót Trà ô long hương đào (có đường) đầy ly",
    ],
    [{ kind: "ice", item: "da", amount: { full: true } }, "Cho đá đầy ly"],
    [{ kind: "ice", item: "da", amount: { mark: 550 } }, "Cho đá tới vạch 550"],
    [{ kind: "muddle" }, "Dầm đều"],
    [{ kind: "muddle", item: "lat_chanh" }, "Dầm Lát chanh"],
    [{ kind: "stir" }, "Khuấy đều"],
    [{ kind: "stir", into: "pitcher" }, "Khuấy đều ca trà"],
    [{ kind: "transfer" }, "Đổ ca trà vào ly"],
    [
      { kind: "add", item: "kem_vani", amount: { n: 1, unit: "vien" } },
      "Thêm 1 viên Kem vani",
    ],
    [
      { kind: "add", item: "lat_chanh", amount: { n: 3, unit: "lat" } },
      "Thêm 3 lát Lát chanh",
    ],
    [{ kind: "add", item: "tam_lot" }, "Thêm Tấm lót chống tràn"],
    [{ kind: "lid", lid: "bang" }, "Đậy nắp bằng, dán chéo băng keo"],
    [{ kind: "lid", lid: "cheese" }, "Đậy nắp kem cheese, dán chéo băng keo"],
    [{ kind: "seal" }, "Ép ly"],
    [{ kind: "shake" }, "Lắc đều"],
  ] as const)("%o → %s", (step, text) => {
    expect(describeStep(step, o)).toBe(text);
  });

  it("không có lựa chọn thì bỏ size", () => {
    expect(describeStep({ kind: "cup" })).toBe("Lấy ly, dán tem");
  });

  it("mọi bước của mọi món mẫu ra câu, không lộ id", () => {
    for (const r of FIXTURE_RECIPES)
      for (const s of resolveRecipe(
        r,
        opt({ size: r.sizes[0] }),
        FIXTURE_DOSES
      ))
        expect(describeStep(s)).not.toMatch(/_|undefined/);
  });
});

describe("describeOptions", () => {
  it("ghép size, đường, đá, topping gọi thêm", () => {
    expect(
      describeOptions(
        opt({ size: "L", sugar: 50, ice: "it", addons: ["hat_e"] })
      )
    ).toBe("Size L · 50% đường · Ít đá · + Hạt é");
    expect(
      describeOptions(
        opt({ sugar: 0, ice: "khong", addons: ["hat_e", "thach_q"] })
      )
    ).toBe("Size M · Không đường · Không đá · + Hạt é, Thạch Q");
    expect(describeOptions(opt({ ice: "nhieu" }))).toBe(
      "Size M · 100% đường · Nhiều đá"
    );
    expect(describeOptions(opt())).toBe("Size M · 100% đường · Đá bình thường");
  });

  it("món chỉ một mức đường thì ghi độ ngọt cố định", () => {
    expect(describeOptions(opt(), sua)).toBe(
      "Size M · Độ ngọt cố định · Đá bình thường"
    );
    expect(describeOptions(opt({ sugar: 70 }), chanh)).toBe(
      "Size M · 70% đường · Đá bình thường"
    );
  });
});
