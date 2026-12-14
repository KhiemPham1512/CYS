import { describe, expect, it } from "vitest";
import { serialQueue } from "./serialQueue";

describe("serialQueue", () => {
  it("chạy lần lượt: việc sau chờ việc trước xong", async () => {
    const run = serialQueue();
    const log: string[] = [];
    let release!: () => void;
    const first = run(
      () =>
        new Promise<void>((r) => {
          release = () => {
            log.push("1");
            r();
          };
        })
    );
    const second = run(async () => {
      log.push("2");
    });
    await Promise.resolve();
    expect(log).toEqual([]);
    release();
    await Promise.all([first, second]);
    expect(log).toEqual(["1", "2"]);
  });

  it("việc trước lỗi thì việc sau vẫn chạy", async () => {
    const run = serialQueue();
    const failed = run(async () => {
      throw new Error("x");
    });
    const ok = run(async () => "ok");
    await expect(failed).rejects.toThrow("x");
    await expect(ok).resolves.toBe("ok");
  });
});
