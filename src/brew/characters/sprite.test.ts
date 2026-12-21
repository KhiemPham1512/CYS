import { readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ROSTER } from "./roster";
import { hatBox, propFor, stickerFor } from "./sprite";

describe("stickerFor", () => {
  it("mỗi tâm trạng có hình dán riêng, bình thường thì không có", () => {
    expect(stickerFor("calm")).toBeNull();
    expect(stickerFor("angry")).toBe("anger");
    expect(stickerFor("crying")).toBe("crying");
    expect(stickerFor("happy")).toBe("sparkles");
    expect(stickerFor("huh")).toBe("question");
    expect(stickerFor("impatient")).toBe("sweat");
  });
});

describe("propFor", () => {
  it("cùng khách luôn cầm cùng một món", () => {
    expect(propFor("meo_ngo")).toBe(propFor("meo_ngo"));
  });
  it("dàn khách cầm đủ ví, tiền, điện thoại", () => {
    const ids = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];
    expect(new Set(ids.map((id) => propFor(id)))).toEqual(
      new Set(["purse", "money", "phone"])
    );
  });
  it("khách có đồ riêng thì cầm đồ đó", () => {
    expect(propFor("meo_chuoi", "banana")).toBe("banana");
  });
});

describe("hatBox", () => {
  it("nón nằm giữa đỉnh đầu, vành nón đè xuống đầu một chút", () => {
    const b = hatBox({ x: 0.5, y: 0.2, w: 0.4 }, 100);
    expect(b.width).toBeCloseTo(40);
    expect(b.left).toBeCloseTo(30);
    expect(b.top).toBeLessThan(20);
    expect(b.top + b.height).toBeGreaterThan(20);
  });
  it("đỉnh đầu chỉ là chóp tai thì nón không bé tí, ngang cả hình thì không quá to", () => {
    expect(hatBox({ x: 0.5, y: 0, w: 0.02 }, 100).width).toBeCloseTo(30);
    expect(hatBox({ x: 0.5, y: 0, w: 0.9 }, 100).width).toBeCloseTo(50);
  });
  it("không thò ra ngoài khung", () => {
    const b = hatBox({ x: 0.98, y: 0, w: 0.4 }, 100);
    expect(b.left + b.width).toBeLessThanOrEqual(100);
    expect(b.top).toBeGreaterThanOrEqual(0);
  });
});

describe("ảnh khách", () => {
  const dir = "assets/brew/characters/";
  const index = readFileSync("src/brew/characters/images.ts", "utf8");
  const credits = readFileSync(dir + "CREDITS.md", "utf8");
  it.each(ROSTER.map((c) => c.id))(
    "%s có ảnh nhẹ, có trong images.ts và CREDITS",
    (id) => {
      expect(statSync(`${dir}${id}.webp`).size).toBeLessThanOrEqual(80 * 1024);
      expect(index).toContain(`  ${id}: {`);
      expect(credits).toContain(`\`${id}.webp\``);
    }
  );
});
