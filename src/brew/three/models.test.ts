import { Mesh, Raycaster, Vector3, type BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { itemsAt } from "../play/zones/logic";
import { benchLayout } from "./bench";
import {
  counterModel,
  counterTop,
  cupRackModel,
  iceLidModel,
  iceScoopModel,
  sauceBottleModel,
  sauceLidModel,
  shelfModel,
  socolaModel,
  trayLidModel,
  waterModel,
} from "./benchProps";
import { coldLayout } from "./cold";
import {
  coldItemModel,
  freezerLidModel,
  freezerModel,
  fridgeDoorModel,
  fridgeModel,
  shelvesModel,
} from "./coldProps";
import { cupModel, cupStackModel, STACK_COUNT } from "./cupShape";
import type { Model } from "./kit";
import { pearlLayout } from "./pearl";
import {
  pearlBodyModel,
  pearlJugModel,
  pearlLidModel,
  pearlTableModel,
} from "./pearlProps";
import { ladleModel } from "./props";
import { teaLayout } from "./tea";
import {
  bucketModel,
  chestModel,
  glassDoorModel,
  sealerModel,
  teaTableModel,
} from "./teaProps";

const bench = benchLayout();
const cold = coldLayout();
const tea = teaLayout();
const pearl = pearlLayout();
const shown = cold.items.filter((s) => s.shape !== "tray");

const ZONES: Record<string, Model[]> = {
  "Bàn đá": [
    counterModel(bench),
    cupRackModel(),
    iceLidModel(),
    iceScoopModel(),
    sauceLidModel(),
    shelfModel(bench),
    socolaModel(),
    waterModel(bench.water),
    ladleModel(),
    cupModel("L"),
    cupStackModel("M", STACK_COUNT.M),
    cupStackModel("L", STACK_COUNT.L),
    ...itemsAt("khay_topping").map(trayLidModel),
    ...itemsAt("ngan_sot").map(sauceBottleModel),
  ],
  "Tủ lạnh": [
    fridgeModel(cold.fridge),
    shelvesModel(cold.fridge),
    fridgeDoorModel(cold.fridge),
    freezerModel(cold.freezer),
    freezerLidModel(cold.freezer),
    ...shown.map(coldItemModel),
  ],
  "Tủ trà": [
    chestModel(tea.chest),
    glassDoorModel(0.8, 0.7, 0.3),
    teaTableModel(tea.counter),
    sealerModel(tea.sealer),
    ...tea.buckets.map(bucketModel),
  ],
  "Bàn trân châu": [
    pearlTableModel(pearl.table),
    ...pearl.slots.map(pearlBodyModel),
    ...pearl.slots.map(pearlLidModel),
    ...pearl.ladles.map((l) => pearlJugModel(l.item)),
  ],
};
const bounds = (model: Model) => {
  const all = model.map(({ geometry }) => {
    geometry.computeBoundingBox();
    return geometry.boundingBox!;
  });
  return all.reduce((a, b) => a.clone().union(b));
};

describe("hình các khu", () => {
  it.each(Object.entries(ZONES))(
    "%s: mỗi vật tối đa 3 lượt vẽ, đủ nhẹ cho máy yếu",
    (_, models) => {
      const seen = new Set<BufferGeometry>();
      for (const model of models) {
        expect(model.length).toBeGreaterThan(0);
        expect(model.length).toBeLessThanOrEqual(3);
        for (const { geometry } of model) {
          seen.add(geometry);
          const { array } = geometry.getAttribute("position");
          expect(array.every((v) => Number.isFinite(v))).toBe(true);
        }
      }
      const corners = [...seen].reduce(
        (sum, g) => sum + g.getAttribute("position").count,
        0
      );
      expect(corners).toBeLessThan(60_000);
    }
  );

  it("đồ trong tủ lạnh, tủ đông nằm gọn trong cỡ đã khai báo", () => {
    for (const slot of shown) {
      const b = bounds(coldItemModel(slot));
      expect(b.min.y, slot.item).toBeGreaterThan(-0.005);
      expect(b.max.y, slot.item).toBeLessThanOrEqual(slot.h + 0.012);
      expect(b.max.x - b.min.x, slot.item).toBeLessThanOrEqual(slot.w + 0.02);
      expect(b.max.z - b.min.z, slot.item).toBeLessThanOrEqual(slot.d + 0.03);
    }
  });

  it("mặt Bàn đá khoét thật: thấy đáy khay, hộc sốt, thùng đá từ trên xuống", () => {
    const top = new Mesh(counterTop(bench));
    const through = (x: number, z: number) =>
      new Raycaster(
        new Vector3(x, 1, z),
        new Vector3(0, -1, 0)
      ).intersectObject(top).length === 0;
    expect(through(0, 0)).toBe(true);
    expect(through(bench.sauceDrawer.x, 0.05)).toBe(true);
    expect(through(bench.iceBin.x, bench.iceBin.z)).toBe(true);
    expect(through(bench.cupRack.x, bench.cupRack.z)).toBe(false);
    expect(through(0, 0.55)).toBe(false);
  });
});
