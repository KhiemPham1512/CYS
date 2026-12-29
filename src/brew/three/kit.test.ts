import { Color, Raycaster, Vector3, Mesh } from "three";
import { describe, expect, it } from "vitest";
import { Kit, softBox } from "./kit";

const sample = () =>
  new Kit()
    .box("steel", "#808080", [0.2, 0.1, 0.4], [1, 0.05, 0])
    .soft("solid", "#FF0000", [0.2, 0.2, 0.2], [0, 0.1, 0])
    .tube("steel", "#FFFFFF", 0.1, 0.05, 0.3, [0, 0.5, 0])
    .model();

describe("softBox", () => {
  it("hộp vát mép kín, đúng cỡ, mọi mặt quay ra ngoài, chỉ 24 đỉnh", () => {
    const g = softBox([0.4, 0.1, 0.2]);
    const p = g.getAttribute("position");
    expect(p.count).toBe(24);
    g.computeBoundingBox();
    const size = g.boundingBox!.getSize(new Vector3());
    expect(size.x).toBeCloseTo(0.4);
    expect(size.y).toBeCloseTo(0.1);
    expect(size.z).toBeCloseTo(0.2);

    const edges = new Map<string, number>();
    const faces = [...g.index!.array];
    for (let i = 0; i < faces.length; i += 3) {
      const ids = faces.slice(i, i + 3);
      const [a, b, c] = ids.map((k) => new Vector3().fromBufferAttribute(p, k));
      const out = b.clone().sub(a).cross(c.clone().sub(a));
      expect(out.dot(a.clone().add(b).add(c))).toBeGreaterThan(0);
      for (const [m, n] of [
        [0, 1],
        [1, 2],
        [2, 0],
      ])
        edges.set(`${ids[m]}>${ids[n]}`, 1);
    }
    for (const key of edges.keys())
      expect(edges.has(key.split(">").reverse().join(">")), key).toBe(true);
  });
});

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
