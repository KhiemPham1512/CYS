// Danh sách nguyên liệu/dụng cụ mà Công thức (DB) tham chiếu bằng id, kèm chỗ đặt trong quầy của game.
// Tên ở đây là tên chung (không thương hiệu). Thiếu nguyên liệu: thêm một dòng ở đây (phiên Lõi công thức).

/** Khu của quầy, vuốt ngang theo thứ tự lanh → da → tra; tranchau là bàn phía sau (nút quay lưng). */
export type ZoneId = "lanh" | "da" | "tra" | "tranchau";

export type StationId =
  | "tu_lanh" // tủ lạnh đứng
  | "tu_dong" // tủ đông
  | "ngan_sot" // ngăn sốt của tủ đá (cửa kéo)
  | "khay_topping" // 9 khay có nắp trong tủ đá
  | "thung_da" // ngăn đá (cửa tủ đá)
  | "ke_dung_cu" // ly, nắp, băng keo, tấm lót, chày, cúp đong; sốt socola và bình nước lọc cùng ngăn trên với ly
  | "tu_tra"
  | "may_ep"
  | "ban_tran_chau";

export type IngredientKind =
  | "tea"
  | "sauce"
  | "milk"
  | "coffee"
  | "juice"
  | "water"
  | "topping"
  | "ice"
  | "extra"
  | "tool";

export type Ingredient = {
  name: string;
  kind: IngredientKind;
  station: StationId;
};

export const INGREDIENTS = {
  // Tủ trà (trà có đường và không đường là hai bình riêng)
  hong_tra_co: { name: "Hồng trà (có đường)", kind: "tea", station: "tu_tra" },
  hong_tra_khong: {
    name: "Hồng trà (không đường)",
    kind: "tea",
    station: "tu_tra",
  },
  tra_xanh_co: {
    name: "Trà xanh hoa nhài (có đường)",
    kind: "tea",
    station: "tu_tra",
  },
  tra_xanh_khong: {
    name: "Trà xanh hoa nhài (không đường)",
    kind: "tea",
    station: "tu_tra",
  },
  olong_co: {
    name: "Trà ô long hương đào (có đường)",
    kind: "tea",
    station: "tu_tra",
  },
  olong_khong: {
    name: "Trà ô long hương đào (không đường)",
    kind: "tea",
    station: "tu_tra",
  },
  bi_dao: { name: "Trà bí đao", kind: "tea", station: "tu_tra" },
  vai_thieu: { name: "Hồng trà vải thiều", kind: "tea", station: "tu_tra" },
  xi_muoi: { name: "Trà xí muội", kind: "tea", station: "tu_tra" },

  // Ngăn sốt trong tủ đá
  cot_chanh: { name: "Nước cốt chanh", kind: "sauce", station: "ngan_sot" },
  cot_oi: { name: "Nước cốt ổi hồng", kind: "sauce", station: "ngan_sot" },
  nuoc_duong: { name: "Nước đường", kind: "sauce", station: "ngan_sot" },
  kem_beo: { name: "Kem béo thực vật", kind: "sauce", station: "ngan_sot" },

  // 9 khay topping (thứ tự mặc định ở DEFAULT_TOPPING_LAYOUT)
  thach_dua: {
    name: "Thạch dừa nguyên vị",
    kind: "topping",
    station: "khay_topping",
  },
  thach_dua_dao: {
    name: "Thạch dừa hương đào",
    kind: "topping",
    station: "khay_topping",
  },
  thach_q: { name: "Thạch Q", kind: "topping", station: "khay_topping" },
  thuy_tinh: {
    name: "Hạt thủy tinh củ năng",
    kind: "topping",
    station: "khay_topping",
  },
  tc_3q: {
    name: "Trân châu 3Q trắng",
    kind: "topping",
    station: "khay_topping",
  },
  aiyu: { name: "Thạch aiyu", kind: "topping", station: "khay_topping" },
  dao_mieng: { name: "Đào miếng", kind: "topping", station: "khay_topping" },
  hat_e: { name: "Hạt é", kind: "topping", station: "khay_topping" },
  suong_sao: {
    name: "Thạch sương sáo",
    kind: "topping",
    station: "khay_topping",
  },
  nuoc_dao: {
    name: "Nước đào (trong lon đào miếng)",
    kind: "juice",
    station: "khay_topping",
  },

  da: { name: "Đá", kind: "ice", station: "thung_da" },

  // Tủ lạnh đứng
  khoai_mon: { name: "Khoai môn nghiền", kind: "topping", station: "tu_lanh" },
  hat_sen: { name: "Hạt sen", kind: "topping", station: "tu_lanh" },
  mut_nho: { name: "Mứt nho", kind: "topping", station: "tu_lanh" },
  pudding_suong_sao: {
    name: "Pudding sương sáo",
    kind: "topping",
    station: "tu_lanh",
  },
  pudding_pho_mai: {
    name: "Pudding phô mai",
    kind: "topping",
    station: "tu_lanh",
  },
  tep_cam: { name: "Tép cam", kind: "topping", station: "tu_lanh" },
  ca_phe: { name: "Cà phê", kind: "coffee", station: "tu_lanh" },
  sua_tuoi: { name: "Sữa tươi", kind: "milk", station: "tu_lanh" },
  sua_dac: { name: "Sữa đặc", kind: "milk", station: "tu_lanh" },
  cot_nho: { name: "Cốt nho", kind: "sauce", station: "tu_lanh" },
  lat_chanh: { name: "Lát chanh", kind: "extra", station: "tu_lanh" },
  chanh_day: { name: "Nước cốt chanh dây", kind: "juice", station: "tu_lanh" },
  nuoc_cam: { name: "Nước ép cam", kind: "juice", station: "tu_lanh" },
  kem_cheese: { name: "Kem cheese", kind: "extra", station: "tu_lanh" },

  kem_vani: { name: "Kem vani", kind: "extra", station: "tu_dong" },

  // Bàn trân châu (phía sau)
  tc_duong_den: {
    name: "Trân châu đường đen",
    kind: "topping",
    station: "ban_tran_chau",
  },
  tc_ngu_sac: {
    name: "Trân châu ngũ sắc",
    kind: "topping",
    station: "ban_tran_chau",
  },
  tc_cu_nang: {
    name: "Trân châu củ năng",
    kind: "topping",
    station: "ban_tran_chau",
  },
  tc_khoai_mon: {
    name: "Trân châu khoai môn",
    kind: "topping",
    station: "ban_tran_chau",
  },
  banh_vuong: {
    name: "Bánh vuông mini đường đen",
    kind: "topping",
    station: "ban_tran_chau",
  },

  // Dụng cụ
  sot_socola: { name: "Sốt socola", kind: "sauce", station: "ke_dung_cu" },
  nuoc_loc: { name: "Nước lọc", kind: "water", station: "ke_dung_cu" }, // ngăn trên bên phải Bàn đá
  tam_lot: { name: "Tấm lót chống tràn", kind: "tool", station: "ke_dung_cu" },
  hop_topping: {
    name: "Hộp đựng topping riêng",
    kind: "tool",
    station: "ke_dung_cu",
  },
} as const satisfies Record<string, Ingredient>;

export type IngredientId = keyof typeof INGREDIENTS;

export function isIngredientId(x: unknown): x is IngredientId {
  return (
    typeof x === "string" &&
    Object.prototype.hasOwnProperty.call(INGREDIENTS, x)
  );
}

/** Thứ tự 9 khay từ trên xuống dưới, trái qua phải; mỗi Chi nhánh đổi được (Cài đặt của game). */
export const DEFAULT_TOPPING_LAYOUT: IngredientId[] = [
  "thach_dua",
  "thach_dua_dao",
  "thach_q",
  "thuy_tinh",
  "tc_3q",
  "aiyu",
  "dao_mieng",
  "hat_e",
  "suong_sao",
];
