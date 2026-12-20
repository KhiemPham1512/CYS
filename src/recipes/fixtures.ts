// Món HƯ CẤU cho test và bản xem thử (repo công khai: không dùng tên/số liệu thật). Phiên G4 sở hữu, mở rộng
// để phủ mọi loại bước.
import type { Recipe, ToppingDose } from "./types";

export const FIXTURE_RECIPES: Recipe[] = [
  {
    id: "fx-tra-may",
    name: "Trà Mây Thử",
    group: "Trà mẫu",
    sort: 1,
    sizes: ["M", "L"],
    sugars: [100, 50, 0],
    ices: ["nhieu", "binhthuong", "it", "khong"],
    addons: true,
    steps: [
      { kind: "cup" },
      {
        kind: "ice",
        amount: {
          cases: [
            { when: { ice: ["nhieu"] }, amount: { full: true } },
            {
              when: { size: ["M"], ice: ["binhthuong"] },
              amount: { mark: 550 },
            },
            {
              when: { size: ["L"], ice: ["binhthuong"] },
              amount: { mark: 750 },
            },
            { when: { ice: ["it"] }, amount: { mark: 250 } },
            { when: { ice: ["khong"] }, amount: null },
          ],
        },
      },
      {
        kind: "pour",
        item: "hong_tra_co",
        amount: {
          cases: [
            { when: { sugar: [0] }, amount: null },
            { when: { size: ["M"] }, amount: { n: 320, unit: "ml" } },
            { when: { size: ["L"] }, amount: { n: 480, unit: "ml" } },
          ],
        },
      },
      { kind: "seal" },
    ],
    notes: ["Món hư cấu để thử."],
  },
  {
    id: "fx-sua-may",
    name: "Sữa Mây Thử",
    group: "Sữa mẫu",
    sort: 2,
    sizes: ["M"],
    sugars: [100],
    ices: ["binhthuong", "it", "khong"],
    addons: false,
    steps: [
      { kind: "cup" },
      { kind: "topping", item: "hat_e", amount: { n: 1, unit: "va" } },
      { kind: "pour", item: "kem_beo", amount: { n: 30, unit: "cc" } },
      { kind: "ice", amount: { mark: 500 } },
      { kind: "pour", item: "olong_co", amount: { full: true } },
      { kind: "seal" },
      { kind: "shake" },
    ],
    notes: [],
  },
];

export const FIXTURE_DOSES: ToppingDose[] = [
  { item: "hat_e", amount: { n: 1, unit: "va" } },
  { item: "tc_duong_den", amount: { n: 1, unit: "va" }, coat: true },
];
