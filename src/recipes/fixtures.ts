// Món HƯ CẤU cho test và bản xem thử (repo công khai: không dùng tên/số liệu thật). Phủ mọi loại bước,
// bảng `cases` (size/đường/đá/topping gọi thêm), bước có `when`, ca trà (đong rồi đổ vào ly), hai kiểu nắp.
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
        item: "da",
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
      {
        kind: "pour",
        item: "hong_tra_khong",
        amount: {
          cases: [
            { when: { sugar: [100] }, amount: null },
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
      { kind: "ice", item: "da", amount: { mark: 500 } },
      { kind: "pour", item: "olong_co", amount: { full: true } },
      { kind: "seal" },
      { kind: "shake" },
    ],
    notes: [],
  },
  {
    id: "fx-chanh-gio",
    name: "Chanh Gió Thử",
    group: "Trà mẫu",
    sort: 3,
    sizes: ["L"],
    sugars: [100, 70, 50, 30, 0],
    ices: ["nhieu", "binhthuong", "it"],
    addons: true,
    steps: [
      { kind: "cup" },
      { kind: "add", item: "lat_chanh", amount: { n: 3, unit: "lat" } },
      { kind: "muddle" },
      { kind: "pour", item: "cot_chanh", amount: { n: 20, unit: "cc" } },
      {
        kind: "pour",
        item: "nuoc_duong",
        amount: {
          cases: [
            { when: { sugar: [100] }, amount: { n: 30, unit: "cc" } },
            { when: { sugar: [70, 50] }, amount: { n: 20, unit: "cc" } },
            { when: { sugar: [30] }, amount: { n: 10, unit: "cc" } },
            { when: { sugar: [0] }, amount: null },
          ],
        },
      },
      { kind: "stir" },
      {
        kind: "ice",
        item: "da",
        amount: {
          cases: [
            { when: { ice: ["nhieu"] }, amount: { full: true } },
            { when: { ice: ["binhthuong"] }, amount: { mark: 700 } },
            { when: { ice: ["it"] }, amount: { mark: 300 } },
          ],
        },
      },
      // Nhiều/bình thường đá: rót thẳng theo vạch; ít đá: đong bằng ca trà rồi đổ vào ly.
      {
        kind: "pour",
        item: "tra_xanh_khong",
        when: { ice: ["nhieu", "binhthuong"] },
        amount: { full: true },
      },
      {
        kind: "pour",
        item: "tra_xanh_khong",
        into: "pitcher",
        when: { ice: ["it"] },
        amount: { n: 600, unit: "ml" },
      },
      { kind: "stir", into: "pitcher", when: { ice: ["it"] } },
      { kind: "transfer", when: { ice: ["it"] } },
      { kind: "seal" },
      { kind: "shake" },
    ],
    notes: ["Dầm nhẹ tay để vỏ chanh không đắng."],
  },
  {
    id: "fx-kem-may",
    name: "Kem Mây Thử",
    group: "Sữa mẫu",
    sort: 4,
    sizes: ["M", "L"],
    sugars: [100, 50],
    ices: ["binhthuong", "khong"],
    addons: true,
    steps: [
      { kind: "cup" },
      {
        kind: "pour",
        item: "kem_beo",
        amount: {
          cases: [
            // Có trân châu đường đen gọi thêm thì giảm kem béo cho đỡ ngấy.
            {
              when: { addon: ["tc_duong_den"], size: ["M"] },
              amount: { n: 20, unit: "cc" },
            },
            { when: { size: ["M"] }, amount: { n: 30, unit: "cc" } },
            {
              when: { addon: ["tc_duong_den"] },
              amount: { n: 30, unit: "cc" },
            },
            { when: {}, amount: { n: 40, unit: "cc" } },
          ],
        },
      },
      {
        kind: "pour",
        item: "sua_tuoi",
        amount: {
          cases: [
            { when: { size: ["M"] }, amount: { n: 150, unit: "ml" } },
            { when: { size: ["L"] }, amount: { n: 220, unit: "ml" } },
          ],
        },
      },
      {
        kind: "ice",
        item: "da",
        when: { ice: ["binhthuong"] },
        amount: { mark: 600 },
      },
      {
        kind: "add",
        item: "kem_vani",
        when: { ice: ["binhthuong"] },
        amount: { n: 1, unit: "vien" },
      },
      // Không đá: kem để hộp riêng, khách tự cho vào.
      {
        kind: "add",
        item: "hop_topping",
        when: { ice: ["khong"] },
        note: "Kem vani để trong hộp riêng.",
      },
      { kind: "add", item: "tam_lot" },
      { kind: "add", item: "kem_cheese", amount: { n: 40, unit: "g" } },
      { kind: "lid", lid: "cheese" },
    ],
    notes: ["Món hư cấu có nắp riêng, không ép ly."],
  },
  {
    id: "fx-ca-phe-may",
    name: "Cà Phê Mây Thử",
    group: "Cà phê mẫu",
    sort: 5,
    sizes: ["M"],
    sugars: [100],
    ices: ["binhthuong"],
    addons: false,
    steps: [
      { kind: "cup" },
      { kind: "pour", item: "sua_dac", amount: { n: 25, unit: "cc" } },
      { kind: "pour", item: "ca_phe", amount: { n: 60, unit: "ml" } },
      { kind: "stir" },
      { kind: "ice", item: "da", amount: { full: true } },
      { kind: "lid", lid: "bang" },
    ],
    notes: [],
  },
  {
    // Hai loại trà múc riêng: game đổ từng ca thẳng vào ly.
    id: "fx-hai-tra",
    name: "Hai Trà Thử",
    group: "Trà mẫu",
    sort: 6,
    sizes: ["M"],
    sugars: [50],
    ices: ["it", "khong"],
    addons: false,
    steps: [
      { kind: "cup" },
      { kind: "ice", item: "da", when: { ice: ["it"] }, amount: { mark: 250 } },
      {
        kind: "pour",
        item: "hong_tra_co",
        into: "pitcher",
        amount: { n: 200, unit: "ml" },
      },
      {
        kind: "pour",
        item: "hong_tra_khong",
        into: "pitcher",
        amount: { n: 150, unit: "ml" },
      },
      { kind: "transfer" },
      { kind: "seal" },
    ],
    notes: [],
  },
  {
    id: "fx-khoai-may",
    name: "Khoai Mây Thử",
    group: "Sữa mẫu",
    sort: 7,
    sizes: ["M"],
    sugars: [100],
    ices: ["binhthuong"],
    addons: false,
    steps: [
      { kind: "cup" },
      {
        kind: "topping",
        item: "khoai_mon",
        amount: { n: 1.5, unit: "va" },
      },
      { kind: "pour", item: "sua_tuoi", amount: { n: 150, unit: "ml" } },
      { kind: "seal" },
    ],
    notes: [],
  },
];

export const FIXTURE_DOSES: ToppingDose[] = [
  { item: "hat_e", amount: { n: 1, unit: "va" } },
  { item: "tc_duong_den", amount: { n: 1, unit: "va" }, coat: true },
  { item: "thach_q", amount: { n: 1.5, unit: "va" } },
];
