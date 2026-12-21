import { describe, expect, it } from "vitest";
import { FIXTURE_DOSES, FIXTURE_RECIPES } from "../../../recipes/fixtures";
import { resolveRecipe } from "../../../recipes/resolve";
import type { DrinkOptions } from "../../../recipes/types";
import { DIFFICULTY } from "../../engine/config";
import { createGame } from "../../engine/game";
import type { GameState } from "../../engine/types";
import {
  amountLabel,
  chipsFor,
  holdAmount,
  itemsAt,
  planFor,
  slotItems,
  toAction,
} from "./logic";

/** Ván có một ly đang chọn của món `recipeId`, đã làm `matched` bước đầu. */
function withCup(
  recipeId: string,
  options: DrinkOptions,
  matched: number[] = [0]
): GameState {
  const s = createGame({
    config: DIFFICULTY.de,
    recipes: FIXTURE_RECIPES,
    toppingDoses: FIXTURE_DOSES,
    characterIds: { regular: ["a"], special: [] },
    seed: 1,
  });
  const recipe = FIXTURE_RECIPES.find((r) => r.id === recipeId)!;
  return {
    ...s,
    orders: [
      {
        id: "o1",
        recipeId,
        options,
        customerId: "c1",
        labelPrinted: true,
        cupId: "k1",
        steps: resolveRecipe(recipe, options, FIXTURE_DOSES),
      },
    ],
    cups: [
      {
        id: "k1",
        size: options.size,
        orderId: "o1",
        done: [],
        pitcher: [],
        sealed: false,
        matched,
      },
    ],
    selectedCupId: "k1",
  };
}

const M: DrinkOptions = {
  size: "M",
  sugar: 100,
  ice: "binhthuong",
  addons: [],
};

describe("planFor", () => {
  it("lấy loại, đơn vị và lượng đích từ bước chưa làm của ly", () => {
    const s = withCup("fx-sua-may", { ...M, addons: [] });
    expect(planFor(s, "kem_beo")).toEqual({
      kind: "pour",
      unit: "cc",
      into: "cup",
      target: { n: 30, unit: "cc" },
    });
    expect(planFor(s, "olong_co").unit).toBe("mark");
    expect(planFor(s, "da")).toMatchObject({ kind: "ice", unit: "mark" });
  });

  it("trà rót vào ly theo ml khi Công thức ghi ml", () => {
    const s = withCup("fx-tra-may", { ...M, sugar: 100 });
    expect(planFor(s, "hong_tra_co")).toMatchObject({
      unit: "ml",
      target: { n: 320, unit: "ml" },
    });
  });

  it("bỏ qua bước đã làm và lọc theo đích ly/ca", () => {
    const s = withCup("fx-chanh-gio", { ...M, size: "L", ice: "it" });
    expect(planFor(s, "tra_xanh_khong")).toMatchObject({
      into: "pitcher",
      unit: "ml",
    });
    // Đổi sang rót vào ly: không có bước khớp → mặc định của trà vào ly.
    expect(planFor(s, "tra_xanh_khong", "cup")).toEqual({
      kind: "pour",
      unit: "mark",
      into: "cup",
    });
  });

  it("nguyên liệu không có trong món: mặc định theo loại nguyên liệu", () => {
    const s = withCup("fx-ca-phe-may", M);
    expect(planFor(s, "thach_q")).toEqual({
      kind: "topping",
      unit: "va",
      into: "cup",
    });
    expect(planFor(s, "lat_chanh")).toMatchObject({ kind: "add", unit: "lat" });
    expect(planFor(s, "nuoc_loc", "pitcher").unit).toBe("ml");
    expect(planFor(s, "cot_chanh").unit).toBe("cc");
  });

  it("không có ly đang chọn vẫn trả mặc định", () => {
    const s = { ...withCup("fx-ca-phe-may", M), selectedCupId: undefined };
    expect(planFor(s, "sua_dac")).toEqual({
      kind: "pour",
      unit: "cc",
      into: "cup",
    });
  });
});

describe("chipsFor", () => {
  it("luôn có lượng đích, xếp tăng dần, không trùng", () => {
    const chips = chipsFor(
      { kind: "pour", unit: "ml", into: "cup", target: { n: 320, unit: "ml" } },
      "M"
    );
    const ns = chips.map((a) => ("n" in a ? a.n : -1));
    expect(ns).toContain(320);
    expect([...ns].sort((a, b) => a - b)).toEqual(ns);
    expect(new Set(ns).size).toBe(ns.length);
  });

  it("vạch: tới dưới vạch đầy của size rồi Đầy ly", () => {
    const chips = chipsFor({ kind: "ice", unit: "mark", into: "cup" }, "L");
    expect(chips.at(-1)).toEqual({ full: true });
    expect(chips.at(-2)).toEqual({ mark: 900 });
    expect(
      chipsFor(
        { kind: "ice", unit: "mark", into: "cup", target: { mark: 550 } },
        "M"
      )
    ).toContainEqual({ mark: 550 });
  });

  it("vá có nửa vá", () => {
    const chips = chipsFor({ kind: "topping", unit: "va", into: "cup" }, "M");
    expect(chips).toContainEqual({ n: 1.5, unit: "va" });
  });
});

describe("holdAmount", () => {
  it("làm tròn 10 với vạch/ml, 1 với cc; tới vạch đầy thành Đầy ly", () => {
    const mark = { kind: "ice", unit: "mark", into: "cup" } as const;
    expect(holdAmount(mark, 543, "M")).toEqual({ mark: 540 });
    expect(holdAmount(mark, 702, "M")).toEqual({ full: true });
    expect(
      holdAmount({ kind: "pour", unit: "cc", into: "cup" }, 19.6, "M")
    ).toEqual({ n: 20, unit: "cc" });
    expect(
      holdAmount({ kind: "pour", unit: "ml", into: "pitcher" }, 596, "M")
    ).toEqual({ n: 600, unit: "ml" });
  });
});

describe("toAction", () => {
  it("dựng đúng action theo loại bước", () => {
    const a = { n: 1, unit: "va" } as const;
    expect(
      toAction("hat_e", { kind: "topping", unit: "va", into: "cup" }, a)
    ).toEqual({ type: "topping", item: "hat_e", amount: a });
    expect(
      toAction(
        "hong_tra_co",
        { kind: "pour", unit: "ml", into: "pitcher" },
        { n: 300, unit: "ml" }
      )
    ).toEqual({
      type: "pour",
      item: "hong_tra_co",
      amount: { n: 300, unit: "ml" },
      into: "pitcher",
    });
    expect(
      toAction("da", { kind: "ice", unit: "mark", into: "cup" }, { mark: 500 })
    ).toEqual({ type: "ice", amount: { mark: 500 } });
    expect(
      toAction(
        "tam_lot",
        { kind: "add", unit: "tam", into: "cup" },
        {
          n: 1,
          unit: "tam",
        }
      ).type
    ).toBe("add");
  });
});

describe("nhãn và trạm", () => {
  it("amountLabel đọc tự nhiên", () => {
    expect(amountLabel({ n: 1.5, unit: "va" })).toBe("1,5 vá");
    expect(amountLabel({ mark: 500 })).toBe("Vạch 500");
    expect(amountLabel({ full: true })).toBe("Đầy ly");
  });

  it("itemsAt liệt kê nguyên liệu theo trạm, slotItems thêm nước đào", () => {
    expect(itemsAt("ngan_sot")).toEqual([
      "cot_chanh",
      "cot_oi",
      "nuoc_duong",
      "kem_beo",
    ]);
    expect(itemsAt("tu_dong")).toEqual(["kem_vani"]);
    expect(slotItems("dao_mieng")).toEqual(["dao_mieng", "nuoc_dao"]);
    expect(slotItems("hat_e")).toEqual(["hat_e"]);
  });
});
