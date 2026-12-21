import { describe, expect, it } from "vitest";
import { loopBounds } from "./loop";

describe("loopBounds", () => {
  it("bỏ mẫu im lặng do bộ mã hóa mp3 chèn ở đầu và cuối", () => {
    const d = new Float32Array([0, 0, 0, 0.2, -0.3, 0.1, 0, 0]);
    expect(loopBounds([d], 2)).toEqual({ start: 1.5, end: 3 });
  });

  it("xét mọi kênh: kênh phải có tiếng sớm hơn thì lấy theo nó", () => {
    const l = new Float32Array([0, 0, 0.5, 0]);
    const r = new Float32Array([0, 0.5, 0, 0]);
    expect(loopBounds([l, r], 1)).toEqual({ start: 1, end: 3 });
  });

  it("bài toàn im lặng: lặp cả bài", () => {
    expect(loopBounds([new Float32Array(4)], 1)).toEqual({ start: 0, end: 4 });
  });
});
