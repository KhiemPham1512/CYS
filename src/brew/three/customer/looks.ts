// Tạo hình khách 3D low-poly: mỗi khách là cùng một bộ khung (đầu, mõm, tai, thân, chân trước) đổi màu
// và phụ kiện; nét mặt đổi theo tâm trạng. TS thuần (không React) để test.
import type { Mood } from "../../engine/types";

export type Ears = "point" | "flop" | "up"; // mèo tai nhọn / chó tai cụp / chó tai dựng
export type Hat = "cap" | "none" | "beanie" | "quaithao";
export type Prop =
  "purse" | "money" | "phone" | "banana" | "mic" | "card" | "fish";

export type Look = {
  species: "cat" | "dog";
  fur: string;
  light: string; // má, cằm, ngực
  muzzle?: string; // mõm khác màu (pug đen, chó già mõm bạc); thiếu = light
  patch?: { color: string; at: "top" | "eye" }; // mảng lông trên đỉnh đầu / quanh một mắt
  ears: Ears;
  earColor?: string; // thiếu = fur
  shirt: string;
  hat: Hat; // "cap" = nón quán
  prop: Prop;
  wide?: number; // khách béo: nở ngang đầu và thân
  glasses?: string; // màu gọng kính
  sunglasses?: boolean;
  necktie?: string;
  hearts?: boolean; // hai trái tim bay hai bên (ông mai)
};

const cat = (
  fur: string,
  light: string,
  shirt: string,
  prop: Prop,
  more: Partial<Look> = {}
): Look => ({
  species: "cat",
  fur,
  light,
  ears: "point",
  shirt,
  hat: "cap",
  prop,
  ...more,
});
const dog = (
  fur: string,
  light: string,
  shirt: string,
  prop: Prop,
  more: Partial<Look> = {}
): Look => ({
  species: "dog",
  fur,
  light,
  ears: "flop",
  shirt,
  hat: "cap",
  prop,
  ...more,
});

export const LOOKS: Record<string, Look> = {
  meo_ngo: cat("#F5F2EC", "#FFFFFF", "#6FA8DC", "purse", {
    patch: { color: "#8E8A86", at: "top" },
  }),
  meo_cau_co: cat("#B07A4E", "#E8D3B8", "#5C6B7A", "phone"),
  meo_khoc_like: cat("#C9773A", "#F3DCC0", "#E57373", "money"),
  meo_bi_la: cat("#E3DFDA", "#FFFFFF", "#9575CD", "money", {
    patch: { color: "#A9A29B", at: "top" },
  }),
  meo_huh: cat("#FFFFFF", "#FFFFFF", "#4DB6AC", "purse", {
    patch: { color: "#E39A4B", at: "eye" },
  }),
  meo_chuoi: cat("#8C8279", "#D9D2CB", "#F7D046", "banana", { hat: "none" }),
  meo_nhech_mep: cat("#A88B63", "#E6D8C3", "#81C784", "money"),
  meo_soc: cat("#FFFFFF", "#FFFFFF", "#F06292", "phone", {
    patch: { color: "#2E2B2B", at: "top" },
  }),
  meo_beo: cat("#B9B6B3", "#F2F0EE", "#FFB74D", "purse", { wide: 1.3 }),
  meo_sang_chanh: cat("#EADBC4", "#FFF8EE", "#BA68C8", "card", {
    sunglasses: true,
  }),
  meo_ha_mieng: cat("#FFFFFF", "#FFFFFF", "#64B5F6", "phone", {
    patch: { color: "#D98A3D", at: "top" },
  }),
  meo_doi: cat("#6E6259", "#CFC4BA", "#90A4AE", "purse"),
  cho_shiba_ngo: dog("#D98B3F", "#FBEBD6", "#4FC3F7", "money", { ears: "up" }),
  cho_shiba_than: dog("#C9813B", "#F6E3CB", "#A1887F", "phone", { ears: "up" }),
  cho_corgi: dog("#E39A4B", "#FFFFFF", "#FF8A65", "purse", { ears: "up" }),
  cho_pug: dog("#E2CBA4", "#F1E3CB", "#AED581", "phone", {
    muzzle: "#4A3F3A",
    earColor: "#4A3F3A",
  }),
  cho_husky: dog("#8E9AA6", "#FFFFFF", "#4DD0E1", "money", { ears: "up" }),
  cho_poodle: dog("#F3E6D8", "#FFF8F0", "#F48FB1", "purse"),
  cho_con_rut_re: dog("#C8A27A", "#F2E3D0", "#FFF176", "card"),
  cho_vang: dog("#E0B062", "#F7E6C4", "#E57373", "money", { ears: "up" }),

  // Khách đặc biệt (nhại người nổi tiếng bằng phụ kiện, không mặt thật).
  cho_lai_van_sua: dog("#DDB271", "#F3E2C2", "#37474F", "card", {
    muzzle: "#E8E4DE",
    hat: "none",
    glasses: "#3E2723",
    necktie: "#C62828",
  }),
  meo_quyen_miu: cat("#E8954A", "#FBE3C8", "#E53935", "mic", {
    hat: "none",
    hearts: true,
  }),
  meo_hoa_mi: cat("#8D5B3A", "#E4C9AE", "#D81B60", "mic", { hat: "none" }),
  cho_den_gau: dog("#2F2C2B", "#5A5452", "#455A64", "fish", { hat: "beanie" }),
  meo_hoa_meowzy: cat("#F1E3CF", "#FFF8EE", "#8D6E63", "mic", {
    hat: "quaithao",
    sunglasses: true,
  }),
  cho_truc_nhan: dog("#E2CBA4", "#F1E3CB", "#FFEB3B", "phone", {
    muzzle: "#4A3F3A",
    earColor: "#4A3F3A",
    hat: "none",
    glasses: "#FF4081",
  }),
  cho_truong_gau: dog("#C69C6D", "#EBD7BC", "#7E57C2", "mic", {
    hat: "none",
    sunglasses: true,
  }),
};

/** Khách lạ (id không có trong bảng) vẫn có hình: mèo xám nón quán. */
export const FALLBACK_LOOK: Look = cat(
  "#B9B6B3",
  "#F2F0EE",
  "#6FA8DC",
  "purse"
);

export const lookFor = (id: string): Look => LOOKS[id] ?? FALLBACK_LOOK;

export type Face = {
  eyes: "dot" | "happy" | "wide" | "squeeze"; // happy: ^ ^ · wide: mắt tròn to · squeeze: > <
  brow: number; // độ nghiêng lông mày (rad): dương = chau vào (giận), âm = xếch lên giữa (lo, buồn); 0 = không vẽ
  mouth: "smile" | "grin" | "frown" | "open" | "flat";
  blush: boolean;
  tears: boolean;
  sweat: boolean;
  tilt: number; // đầu nghiêng cố định (rad)
};

const FACES: Record<Mood, Face> = {
  calm: {
    eyes: "dot",
    brow: 0,
    mouth: "smile",
    blush: false,
    tears: false,
    sweat: false,
    tilt: 0,
  },
  happy: {
    eyes: "happy",
    brow: 0,
    mouth: "grin",
    blush: true,
    tears: false,
    sweat: false,
    tilt: 0,
  },
  impatient: {
    eyes: "dot",
    brow: -0.35,
    mouth: "flat",
    blush: false,
    tears: false,
    sweat: true,
    tilt: 0,
  },
  angry: {
    eyes: "dot",
    brow: 0.5,
    mouth: "frown",
    blush: true,
    tears: false,
    sweat: false,
    tilt: 0,
  },
  huh: {
    eyes: "wide",
    brow: -0.2,
    mouth: "open",
    blush: false,
    tears: false,
    sweat: false,
    tilt: 0.3,
  },
  crying: {
    eyes: "squeeze",
    brow: -0.45,
    mouth: "open",
    blush: false,
    tears: true,
    sweat: false,
    tilt: 0,
  },
};

export const faceFor = (mood: Mood): Face => FACES[mood];

/** Tâm x (đơn vị cảnh, mỗi ô rộng 1) của ô `i` trong `slots` ô, hàng canh giữa quanh 0. */
export const slotX = (i: number, slots: number) => i - (slots - 1) / 2;
