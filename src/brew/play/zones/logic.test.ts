import { describe, expect, it } from "vitest";
import { FIXTURE_DOSES, FIXTURE_RECIPES } from "../../../recipes/fixtures";
import type { IngredientId } from "../../../recipes/ingredients";
import { resolveRecipe } from "../../../recipes/resolve";
import type { DrinkOptions } from "../../../recipes/types";
import { DIFFICULTY } from "../../engine/config";
import { createGame, reduce } from "../../engine/game";
import type { Difficulty, GameState } from "../../engine/types";
import {
  amountLabel,
  isScoop,
  itemsAt,
  planFor,
  scoopAction,
  scoopText,
} from "./logic";

/** Ván có một ly đang chọn của món `recipeId`, đã làm `matched` bước đầu. */
function withCup(
  recipeId: string,
  options: DrinkOptions,
  matched: number[] = [0],
  difficulty: Difficulty = "de"
): GameState {
  const s = createGame({
    config: DIFFICULTY[difficulty],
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

describe("nhãn và trạm", () => {
  it("amountLabel đọc tự nhiên", () => {
    expect(amountLabel({ n: 1.5, unit: "va" })).toBe("1,5 vá");
    expect(amountLabel({ mark: 500 })).toBe("Vạch 500");
    expect(amountLabel({ full: true })).toBe("Đầy ly");
  });

  it("itemsAt liệt kê nguyên liệu theo trạm", () => {
    expect(itemsAt("ngan_sot")).toEqual([
      "cot_chanh",
      "cot_oi",
      "nuoc_duong",
      "kem_beo",
    ]);
    expect(itemsAt("tu_dong")).toEqual(["kem_vani"]);
  });
});

describe("isScoop", () => {
  it("đúng với topping (trừ khoai_mon) và lat_chanh; sai với món khác", () => {
    for (const id of [
      "thach_dua",
      "thach_q",
      "dao_mieng",
      "hat_e",
      "hat_sen",
      "mut_nho",
      "pudding_suong_sao",
      "pudding_pho_mai",
      "tep_cam",
      "lat_chanh",
      "tc_duong_den",
      "tc_ngu_sac",
      "banh_vuong",
    ] as const) {
      expect(isScoop(id)).toBe(true);
    }

    for (const id of [
      "khoai_mon",
      "da",
      "nuoc_dao",
      "kem_vani",
      "kem_cheese",
      "hong_tra_co",
      "nuoc_loc",
      "cot_chanh",
      "sua_dac",
      "tam_lot",
    ] as const) {
      expect(isScoop(id)).toBe(false);
    }
  });
});

describe("scoopAction", () => {
  it("dùng planFor, góp part:true; chỉ nửa khi đơn vị là vá", () => {
    const s = withCup("fx-sua-may", M);
    expect(scoopAction(s, "hat_e")).toEqual({
      type: "topping",
      item: "hat_e",
      amount: { n: 1, unit: "va" },
      part: true,
    });
    expect(scoopAction(s, "hat_e", true)).toEqual({
      type: "topping",
      item: "hat_e",
      amount: { n: 0.5, unit: "va" },
      part: true,
    });

    const chanh = withCup("fx-chanh-gio", { ...M, size: "L" });
    expect(scoopAction(chanh, "lat_chanh")).toEqual({
      type: "add",
      item: "lat_chanh",
      amount: { n: 1, unit: "lat" },
      part: true,
    });
    expect(scoopAction(chanh, "lat_chanh", true)).toEqual({
      type: "add",
      item: "lat_chanh",
      amount: { n: 1, unit: "lat" },
      part: true,
    });

    const caPhe = withCup("fx-ca-phe-may", M);
    expect(scoopAction(caPhe, "thach_q")).toEqual({
      type: "topping",
      item: "thach_q",
      amount: { n: 1, unit: "va" },
      part: true,
    });
  });
});

describe("đơn vị khi món không có trong Công thức", () => {
  it("đào miếng tính miếng, pudding sương sáo tính cái, còn lại tính vá", () => {
    const unit = (id: IngredientId) =>
      planFor(withCup("fx-ca-phe-may", M), id).unit;
    expect(unit("dao_mieng")).toBe("mieng");
    expect(unit("pudding_suong_sao")).toBe("cai");
    expect(unit("mut_nho")).toBe("va");
  });
});

describe("scoopText", () => {
  it("Dễ và Vừa hiện số đã góp kèm đích khi món có bước cùng đơn vị", () => {
    for (const diff of ["de", "vua"] as const) {
      let s = withCup("fx-sua-may", M, [0], diff);
      expect(scoopText(s, "hat_e")).toBe("0 / 1 vá");
      s = reduce(s, scoopAction(s, "hat_e"));
      expect(scoopText(s, "hat_e")).toBe("1 / 1 vá");

      // Món không có bước cho nguyên liệu này: chỉ hiện số đã góp.
      expect(scoopText(s, "thach_dua")).toBe("0 vá");
    }

    let tra = withCup("fx-tra-may", { ...M, addons: ["thach_q"] }, [0], "vua");
    expect(scoopText(tra, "thach_q")).toBe("0 / 1,5 vá");
    tra = reduce(tra, scoopAction(tra, "thach_q", true));
    expect(scoopText(tra, "thach_q")).toBe("0,5 / 1,5 vá");
    tra = reduce(tra, scoopAction(tra, "thach_q"));
    expect(scoopText(tra, "thach_q")).toBe("1,5 / 1,5 vá");
    // part của thach_q không cộng sang món khác.
    expect(scoopText(tra, "hat_e")).toBe("0 vá");

    let chanh = withCup("fx-chanh-gio", { ...M, size: "L" }, [0], "de");
    expect(scoopText(chanh, "lat_chanh")).toBe("0 / 3 lát");
    chanh = reduce(chanh, scoopAction(chanh, "lat_chanh"));
    expect(scoopText(chanh, "lat_chanh")).toBe("1 / 3 lát");

    const noCup = { ...withCup("fx-sua-may", M), selectedCupId: undefined };
    expect(scoopText(noCup, "hat_e")).toBe("0 vá");
  });

  it("Khó (inputMode free) chỉ hiện số đã góp, không hiện đích", () => {
    let s = withCup("fx-sua-may", M, [0], "kho");
    expect(scoopText(s, "hat_e")).toBe("0 vá");
    s = reduce(s, { type: "door", door: "nap_khay_7", open: true });
    s = reduce(s, scoopAction(s, "hat_e"));
    expect(scoopText(s, "hat_e")).toBe("1 vá");

    let chanh = withCup("fx-chanh-gio", { ...M, size: "L" }, [0], "kho");
    expect(scoopText(chanh, "lat_chanh")).toBe("0 lát");
    chanh = reduce(chanh, { type: "door", door: "cua_tu_lanh", open: true });
    chanh = reduce(chanh, scoopAction(chanh, "lat_chanh"));
    expect(scoopText(chanh, "lat_chanh")).toBe("1 lát");
  });
});
