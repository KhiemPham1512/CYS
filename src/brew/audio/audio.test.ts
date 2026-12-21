import { describe, expect, it } from "vitest";
import { SFX_PRESETS } from "./presets";
import { zzfxSamples } from "./zzfx";

describe("zzfxSamples", () => {
  it("độ dài = attack + decay + sustain + release (giây × sampleRate) + 9 mẫu chống bụp", () => {
    const s = zzfxSamples([1, 0, 440, 0.1, 0.2, 0.3], 1000);
    expect(s.length).toBe(609);
  });

  it("randomness 0 cho kết quả lặp lại được", () => {
    const a = zzfxSamples([1, 0, 440, 0, 0.05, 0.05], 8000);
    const b = zzfxSamples([1, 0, 440, 0, 0.05, 0.05], 8000);
    expect(Array.from(a)).toEqual(Array.from(b));
  });
});

describe("SFX_PRESETS", () => {
  for (const [name, params] of Object.entries(SFX_PRESETS)) {
    it(`${name}: có tiếng, không quá 1 s, không vỡ tiếng`, () => {
      const s = zzfxSamples(params, 22050, () => 0.5);
      expect(s.length).toBeGreaterThan(0);
      expect(s.length / 22050).toBeLessThanOrEqual(1);
      let peak = 0;
      for (const v of s) {
        expect(Number.isFinite(v)).toBe(true);
        peak = Math.max(peak, Math.abs(v));
      }
      expect(peak).toBeGreaterThan(0.01);
      expect(peak).toBeLessThanOrEqual(1);
    });
  }
});
