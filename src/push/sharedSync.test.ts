import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  SHARED,
  target,
  withTsExtensions,
} from "../../scripts/sync-function-shared.mjs";

describe("withTsExtensions", () => {
  it("thêm .ts cho import tương đối, giữ nguyên import gói và import đã có đuôi", () => {
    expect(
      withTsExtensions(
        'import type { Lot } from "./ledger";\nimport { x } from "../lib/database.types";\nimport { y } from "./qty.ts";\nimport z from "react";'
      )
    ).toBe(
      'import type { Lot } from "./ledger.ts";\nimport { x } from "../lib/database.types.ts";\nimport { y } from "./qty.ts";\nimport z from "react";'
    );
  });
});

describe("bản chép cho Edge Function", () => {
  it.each(SHARED)(
    "%s khớp bản gốc (chạy node scripts/sync-function-shared.mjs)",
    (file) => {
      expect(readFileSync(target(file), "utf8").replace(/\r\n/g, "\n")).toBe(
        withTsExtensions(readFileSync(file, "utf8"))
      );
    }
  );
});
