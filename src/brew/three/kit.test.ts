import { Color, Raycaster, Vector3, Mesh } from "three";
import { describe, expect, it } from "vitest";
import { Kit } from "./kit";

const sample = () =>
  new Kit()
    .box("steel", "#808080", [0.2, 0.1, 0.4], [1, 0.05, 0])
    .soft("solid", "#FF0000", [0.2, 0.2, 0.2], [0, 0.1, 0])
    .tube("steel", "#FFFFFF", 0.1, 0.05, 0.3, [0, 0.5, 0])
    .model();

describe("Kit", () => {
  it("gộp mọi chi tiết cùng chất liệu vào một lưới để ít lượt vẽ", () => {
    const model = sample();
    expect(model.map((m) => m.look).sort()).toEqual(["solid", "steel"]);
    const steel = model.find((m) => m.look === "steel")!.geometry;
    steel.computeBoundingBox();
    expect(steel.boundingBox!.min.x).toBeCloseTo(-0.1);
    expect(steel.boundingBox!.max.x).toBeCloseTo(1.1);
    expect(steel.boundingBox!.min.y).toBeCloseTo(0);
    expect(steel.boundingBox!.max.y).toBeCloseTo(0.8);
  });

  it("giữ màu riêng của từng chi tiết theo đỉnh", () => {
    const solid = sample().find((m) => m.look === "solid")!.geometry;
    const c = solid.getAttribute("color");
    const red = new Color("#FF0000");
    for (let i = 0; i < c.count; i++) {
      expect(c.getX(i)).toBeCloseTo(red.r);
      expect(c.getY(i)).toBeCloseTo(0);
    }
  });

  it("tấm phẳng có lỗ: tia đi thẳng qua lỗ, mép vẫn đặc", () => {
    const [{ geometry }] = new Kit()
      .plate("steel", "#FFFFFF", [1, 0.02, 1], [0, 0, 0], 0.05, [
        { x: 0, z: 0, w: 0.4, d: 0.4, r: 0.02 },
      ])
      .model();
    const down = (x: number) =>
      new Raycaster(
        new Vector3(x, 1, 0.01),
        new Vector3(0, -1, 0)
      ).intersectObject(new Mesh(geometry));
    expect(down(0)).toHaveLength(0);
    expect(down(0.35)[0].point.y).toBeCloseTo(0.02);
  });
});
