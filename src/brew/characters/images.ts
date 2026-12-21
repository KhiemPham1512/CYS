// Sinh bởi scripts/characters/build.py: không sửa tay (sửa sources.json rồi chạy lại).
import type { ImageSourcePropType } from "react-native";

/** Vị trí đỉnh đầu trong khung vuông (tỉ lệ 0..1) để đội nón. */
export type HeadAnchor = { x: number; y: number; w: number; tilt?: number };

export type HatKind = "cap" | "none" | "beanie" | "quaithao";
export type PropName =
  "purse" | "money" | "phone" | "banana" | "mic" | "card" | "fish";
export type ExtraName = "glasses" | "sunglasses" | "necktie" | "heart";
/** Phụ kiện cosplay: tâm (x, y) và bề ngang w theo tỉ lệ khung, r: độ xoay. */
export type Extra = {
  e: ExtraName;
  x: number;
  y: number;
  w: number;
  r?: number;
};

export type CharacterImage = {
  src: ImageSourcePropType;
  head: HeadAnchor;
  hat?: HatKind; // mặc định nón quán
  prop?: PropName; // mặc định ví/tiền/điện thoại theo id
  extras?: Extra[];
};

export const CHARACTER_IMAGES: Record<string, CharacterImage> = {
  cho_con_rut_re: {
    src: require("../../../assets/brew/characters/cho_con_rut_re.webp"),
    head: { x: 0.661, y: 0.272, w: 0.407 },
  },
  cho_corgi: {
    src: require("../../../assets/brew/characters/cho_corgi.webp"),
    head: { x: 0.502, y: 0.1, w: 0.506 },
  },
  cho_den_gau: {
    src: require("../../../assets/brew/characters/cho_den_gau.webp"),
    head: { x: 0.551, y: 0.1, w: 0.509 },
    hat: "beanie",
    prop: "fish",
  },
  cho_husky: {
    src: require("../../../assets/brew/characters/cho_husky.webp"),
    head: { x: 0.565, y: 0.1, w: 0.231 },
  },
  cho_lai_van_sua: {
    src: require("../../../assets/brew/characters/cho_lai_van_sua.webp"),
    head: { x: 0.499, y: 0.1, w: 0.444 },
    hat: "none",
    prop: "card",
    extras: [
      { e: "glasses", x: 0.47, y: 0.33, w: 0.55 },
      { e: "necktie", x: 0.6, y: 0.9, w: 0.26 },
    ],
  },
  cho_poodle: {
    src: require("../../../assets/brew/characters/cho_poodle.webp"),
    head: { x: 0.559, y: 0.1, w: 0.255 },
  },
  cho_pug: {
    src: require("../../../assets/brew/characters/cho_pug.webp"),
    head: { x: 0.619, y: 0.256, w: 0.391 },
  },
  cho_shiba_ngo: {
    src: require("../../../assets/brew/characters/cho_shiba_ngo.webp"),
    head: { x: 0.496, y: 0.1, w: 0.295 },
  },
  cho_shiba_than: {
    src: require("../../../assets/brew/characters/cho_shiba_than.webp"),
    head: { x: 0.78, y: 0.13, w: 0.32 },
  },
  cho_truc_nhan: {
    src: require("../../../assets/brew/characters/cho_truc_nhan.webp"),
    head: { x: 0.502, y: 0.344, w: 0.384 },
    hat: "none",
    extras: [{ e: "glasses", x: 0.47, y: 0.49, w: 0.36 }],
  },
  cho_truong_gau: {
    src: require("../../../assets/brew/characters/cho_truong_gau.webp"),
    head: { x: 0.499, y: 0.1, w: 0.39 },
    hat: "none",
    prop: "mic",
    extras: [{ e: "sunglasses", x: 0.57, y: 0.38, w: 0.42, r: -8 }],
  },
  cho_vang: {
    src: require("../../../assets/brew/characters/cho_vang.webp"),
    head: { x: 0.435, y: 0.1, w: 0.282 },
  },
  meo_beo: {
    src: require("../../../assets/brew/characters/meo_beo.webp"),
    head: { x: 0.27, y: 0.15, w: 0.32 },
  },
  meo_bi_la: {
    src: require("../../../assets/brew/characters/meo_bi_la.webp"),
    head: { x: 0.582, y: 0.221, w: 0.455 },
  },
  meo_cau_co: {
    src: require("../../../assets/brew/characters/meo_cau_co.webp"),
    head: { x: 0.522, y: 0.1, w: 0.367 },
  },
  meo_chuoi: {
    src: require("../../../assets/brew/characters/meo_chuoi.webp"),
    head: { x: 0.513, y: 0.1, w: 0.552 },
    prop: "banana",
  },
  meo_doi: {
    src: require("../../../assets/brew/characters/meo_doi.webp"),
    head: { x: 0.38, y: 0.1, w: 0.4 },
  },
  meo_ha_mieng: {
    src: require("../../../assets/brew/characters/meo_ha_mieng.webp"),
    head: { x: 0.491, y: 0.1, w: 0.36 },
  },
  meo_hoa_meowzy: {
    src: require("../../../assets/brew/characters/meo_hoa_meowzy.webp"),
    head: { x: 0.485, y: 0.1, w: 0.43 },
    hat: "quaithao",
    prop: "mic",
    extras: [{ e: "sunglasses", x: 0.5, y: 0.46, w: 0.52 }],
  },
  meo_hoa_mi: {
    src: require("../../../assets/brew/characters/meo_hoa_mi.webp"),
    head: { x: 0.532, y: 0.1, w: 0.425 },
    hat: "none",
    prop: "mic",
  },
  meo_huh: {
    src: require("../../../assets/brew/characters/meo_huh.webp"),
    head: { x: 0.41, y: 0.13, w: 0.36, tilt: -14 },
  },
  meo_khoc_like: {
    src: require("../../../assets/brew/characters/meo_khoc_like.webp"),
    head: { x: 0.45, y: 0.1, w: 0.397 },
  },
  meo_ngo: {
    src: require("../../../assets/brew/characters/meo_ngo.webp"),
    head: { x: 0.601, y: 0.1, w: 0.322 },
  },
  meo_nhech_mep: {
    src: require("../../../assets/brew/characters/meo_nhech_mep.webp"),
    head: { x: 0.426, y: 0.411, w: 0.389 },
  },
  meo_quyen_miu: {
    src: require("../../../assets/brew/characters/meo_quyen_miu.webp"),
    head: { x: 0.44, y: 0.1, w: 0.357 },
    hat: "none",
    prop: "mic",
    extras: [
      { e: "heart", x: 0.12, y: 0.62, w: 0.2, r: -12 },
      { e: "heart", x: 0.9, y: 0.62, w: 0.2, r: 12 },
    ],
  },
  meo_sang_chanh: {
    src: require("../../../assets/brew/characters/meo_sang_chanh.webp"),
    head: { x: 0.455, y: 0.1, w: 0.349 },
  },
  meo_soc: {
    src: require("../../../assets/brew/characters/meo_soc.webp"),
    head: { x: 0.524, y: 0.1, w: 0.437 },
  },
};
