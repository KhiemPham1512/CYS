import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Máy chủ giả: sổ là các seq trong `serverSeqs`; ghi lại các lần hỏi `seq > X`.
let serverSeqs: number[] = [];
const askedAfter: number[] = [];
vi.mock("../lib/supabase", () => ({
  supabase: {
    from: () => {
      let head = false;
      let after = 0;
      const q = {
        select: (_c: string, o?: { head?: boolean }) => ((head = !!o?.head), q),
        eq: () => q,
        gt: (_c: string, v: number) => ((after = v), askedAfter.push(v), q),
        order: () => q,
        limit: () => q,
        then: (ok: (r: unknown) => unknown) =>
          ok(
            head
              ? { count: serverSeqs.length, error: null }
              : {
                  data: serverSeqs
                    .filter((s) => s > after)
                    .map((seq) => ({ seq })),
                  error: null,
                }
          ),
      };
      return q;
    },
  },
}));
vi.mock("../lib/subscribeTables", () => ({ subscribeTables: vi.fn() }));
vi.mock("./ledgerStore", () => ({
  readLedgerText: vi.fn(),
  writeLedgerText: vi.fn(),
  clearLedgers: vi.fn(),
}));

import { clearMovementCaches, loadMovements, resetMovementCache } from "./api";
import { clearLedgers, readLedgerText, writeLedgerText } from "./ledgerStore";
import { encodeLedger } from "./movementCache";
import type { Tables } from "../lib/database.types";

const rows = (...seqs: number[]) =>
  seqs.map((seq) => ({ seq }) as Tables<"stock_movements">);
const onDisk = (...seqs: number[]) =>
  vi
    .mocked(readLedgerText)
    .mockResolvedValue(encodeLedger({ rows: rows(...seqs) }));

beforeEach(async () => {
  await clearMovementCaches();
  vi.clearAllMocks();
  vi.mocked(readLedgerText).mockResolvedValue(null);
  vi.mocked(writeLedgerText).mockResolvedValue();
  askedAfter.length = 0;
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("loadMovements với bản lưu trên máy", () => {
  it("có bản lưu: chỉ tải dòng mới rồi lưu lại", async () => {
    onDisk(1, 2);
    serverSeqs = [1, 2, 3];
    expect(await loadMovements("b1")).toEqual(rows(1, 2, 3));
    expect(askedAfter).toEqual([2]);
    await vi.advanceTimersByTimeAsync(3000);
    expect(writeLedgerText).toHaveBeenCalledWith(
      "b1",
      encodeLedger({ rows: rows(1, 2, 3) })
    );
  });

  it("sổ không đổi thì không ghi lại", async () => {
    onDisk(1, 2);
    serverSeqs = [1, 2];
    await loadMovements("b1");
    await vi.advanceTimersByTimeAsync(3000);
    expect(writeLedgerText).not.toHaveBeenCalled();
  });

  it("resetMovementCache: bỏ qua bản lưu, tải đủ", async () => {
    onDisk(1, 2);
    serverSeqs = [1, 2, 3];
    resetMovementCache("b1");
    expect(await loadMovements("b1")).toEqual(rows(1, 2, 3));
    expect(readLedgerText).not.toHaveBeenCalled();
    expect(askedAfter).toEqual([0]);
  });

  it("đăng xuất giữa lúc đang tải: không ghi lại sổ cũ", async () => {
    let finishRead!: (t: string | null) => void;
    vi.mocked(readLedgerText).mockReturnValue(
      new Promise((r) => (finishRead = r))
    );
    serverSeqs = [1];
    const loading = loadMovements("b1");
    await clearMovementCaches();
    finishRead(null);
    await loading;
    await vi.advanceTimersByTimeAsync(3000);
    expect(writeLedgerText).not.toHaveBeenCalled();
  });

  it("đăng xuất chờ lần ghi đang chạy xong rồi mới xóa", async () => {
    let finishWrite!: () => void;
    vi.mocked(writeLedgerText).mockReturnValue(
      new Promise<void>((r) => (finishWrite = r))
    );
    serverSeqs = [1];
    await loadMovements("b1");
    await vi.advanceTimersByTimeAsync(3000);
    const clearing = clearMovementCaches();
    await Promise.resolve();
    expect(clearLedgers).not.toHaveBeenCalled();
    finishWrite();
    await clearing;
    expect(clearLedgers).toHaveBeenCalledTimes(1);
  });
});
