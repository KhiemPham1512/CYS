import { describe, expect, it } from "vitest";
import {
  chord,
  drums,
  glide,
  lateVibrato,
  midi,
  ornament,
  pattern,
  seq,
  wrapTail,
} from "./lib.mjs";

describe("midi", () => {
  it("đọc tên nốt, C4 = 60", () => {
    expect(midi("C4")).toBe(60);
    expect(midi("A4")).toBe(69);
    expect(midi("F#3")).toBe(54);
    expect(midi("Bb2")).toBe(46);
  });
  it("tên sai thì ném lỗi", () => {
    expect(() => midi("H4")).toThrow();
  });
});

describe("chord", () => {
  it("dựng nốt hợp âm từ ký hiệu", () => {
    expect(chord("C", 4)).toEqual([60, 64, 67]);
    expect(chord("Am7", 3)).toEqual([57, 60, 64, 67]);
    expect(chord("F#m", 3)).toEqual([54, 57, 61]);
  });
  it("loại hợp âm lạ thì ném lỗi", () => {
    expect(() => chord("Cxyz", 4)).toThrow();
  });
});

describe("seq", () => {
  it("nốt, nghỉ, hợp âm, độ dài mặc định theo nốt trước", () => {
    const ev = seq("C4:1 r:.5 E4+G4:1/2 D4", 4);
    expect(ev).toEqual([
      { beat: 4, note: 60, dur: 1, vel: 90 },
      { beat: 5.5, note: 64, dur: 0.5, vel: 90 },
      { beat: 5.5, note: 67, dur: 0.5, vel: 90 },
      { beat: 6, note: 62, dur: 0.5, vel: 90 },
    ]);
  });
  it("! nhấn mạnh, ? nhẹ", () => {
    const ev = seq("C4:1! D4?");
    expect(ev.map((e) => e.vel)).toEqual([110, 60]);
  });
});

describe("pattern", () => {
  it("chỉ số nốt hợp âm theo vòng, ^ lên quãng tám, lặp theo từng hợp âm", () => {
    const ev = pattern(["C", "G"], "0:1 2^:1", { oct: 3, beatsPer: 2 });
    expect(ev.map((e) => [e.beat, e.note])).toEqual([
      [0, 48],
      [1, 67],
      [2, 55],
      [3, 74],
    ]);
  });
  it("mẫu ngắn hơn hợp âm thì lặp lại cho đủ", () => {
    const ev = pattern(["C"], "0:1/2 1", { oct: 4, beatsPer: 2 });
    expect(ev.map((e) => e.note)).toEqual([60, 64, 60, 64]);
  });
  it("chỉ số vượt số nốt thì lên quãng tám", () => {
    const ev = pattern(["C"], "3:1", { oct: 4, beatsPer: 1 });
    expect(ev[0].note).toBe(72);
  });
});

describe("drums", () => {
  it("mẫu 16 bước một ô nhịp, lặp theo số ô nhịp", () => {
    const ev = drums(2, { kick: "x.......X......." });
    expect(ev.map((e) => [e.beat, e.note, e.vel])).toEqual([
      [0, 36, 95],
      [2, 36, 120],
      [4, 36, 95],
      [6, 36, 120],
    ]);
  });
});

describe("wrapTail", () => {
  it("cộng phần đuôi vào đầu để lặp liền mạch", () => {
    const out = wrapTail(new Float32Array([1, 2, 3, 4, 5, 6]), 4);
    expect(Array.from(out)).toEqual([6, 8, 3, 4]);
  });
});

describe("glide", () => {
  it("nốt ngắn về thẳng cao độ đúng", () => {
    expect(glide(0.25, 2, 44100)).toEqual([{ offset: 0, value: 8192 }]);
  });
  it("nốt dài vuốt từ thấp lên, kết thúc đúng giữa sau ~0,12 s", () => {
    const g = glide(1, 2, 44100);
    expect(g[0]).toEqual({ offset: 0, value: 0 });
    expect(g.at(-1)).toEqual({ offset: 5292, value: 8192 });
    expect(g.every((x, i) => i === 0 || x.value > g[i - 1].value)).toBe(true);
  });
});

describe("ornament", () => {
  it("láy nốt kế trên (hoặc kế dưới nếu là nốt cao nhất) của chính câu, trước nốt dài thứ 1, 3, 5…", () => {
    const ev = ornament(seq("A4:2 C5:2 E5:2 C5:1"));
    expect(ev.map((e) => [e.beat, e.note, e.dur])).toEqual([
      [0, 72, 1 / 8],
      [1 / 8, 69, 2 - 1 / 8],
      [2, 72, 2],
      [4, 72, 1 / 8],
      [4 + 1 / 8, 76, 2 - 1 / 8],
      [6, 72, 1],
    ]);
  });
});

describe("lateVibrato", () => {
  it("nốt ngắn không rung; nốt dài tắt rung lúc bật rồi tăng dần từ 0,45 s", () => {
    expect(lateVibrato(0.5, 40, 22050, 44100)).toEqual([
      { offset: 0, value: 0 },
    ]);
    const v = lateVibrato(2, 40, 22050, 44100);
    expect(v[0]).toEqual({ offset: 0, value: 0 });
    expect(v[1].offset).toBe(Math.round(0.45 * 44100));
    expect(v.at(-1).value).toBe(40);
    expect(v.every((x) => x.offset < 2 * 22050)).toBe(true);
  });
});
