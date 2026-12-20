// Dàn khách. Phiên G8 sở hữu file này: đặt tên, thêm 6 khách đặc biệt; G7 chỉ đọc (tìm ảnh theo concept).
import type { Character } from "./types";

const cat = (id: string, name: string, concept: string): Character => ({
  id,
  name,
  species: "cat",
  special: false,
  concept,
  voice: "meow",
});
const dog = (id: string, name: string, concept: string): Character => ({
  id,
  name,
  species: "dog",
  special: false,
  concept,
  voice: "woof",
});

export const ROSTER: Character[] = [
  cat(
    "meo_ngo",
    "Mèo Ngơ",
    "mèo mặt ngơ ngác đứng ở ô gọi món, cầm ví (kiểu meme xin một cái hamburger)"
  ),
  cat("meo_cau_co", "Mèo Cau Có", "mèo mặt cau có, khó tính, chê chậm"),
  cat(
    "meo_khoc_like",
    "Mèo Tui Ổn",
    "mèo rơm rớm nước mắt giơ ngón cái, chờ lâu vẫn nói không sao"
  ),
  cat("meo_bi_la", "Mèo Cãi", "mèo ngồi bàn bị la, cãi lại, bối rối"),
  cat("meo_huh", "Mèo Huh", "mèo nghiêng đầu hỏi lại 'Huh?'"),
  cat("meo_chuoi", "Mèo Chuối", "mèo mặc đồ chuối, buồn rười rượi"),
  cat("meo_nhech_mep", "Mèo Nhếch Mép", "mèo cười đểu, hay bắt bẻ"),
  cat("meo_soc", "Mèo Sốc", "mèo tròn mắt há miệng sốc"),
  cat("meo_beo", "Mèo Béo", "mèo béo lười, gọi thêm nhiều topping"),
  cat("meo_sang_chanh", "Mèo Sang Chảnh", "mèo đeo kính râm, sang chảnh"),
  cat("meo_ha_mieng", "Mèo Há Miệng", "mèo há miệng 'pop' liên tục, vui vẻ"),
  cat("meo_doi", "Mèo Dỗi", "mèo giận dỗi im lặng, quay mặt đi"),
  dog("cho_shiba_ngo", "Shiba Ngố", "chó shiba mặt ngố, nhếch mày"),
  dog("cho_shiba_than", "Shiba Than", "chó shiba buồn đời, than thở"),
  dog("cho_corgi", "Corgi Mông Bự", "chó corgi vui vẻ, lắc mông"),
  dog("cho_pug", "Pug Nhăn", "chó pug mặt nhăn, ngái ngủ"),
  dog("cho_husky", "Husky Drama", "chó husky làm quá, hú"),
  dog("cho_poodle", "Poodle Điệu", "chó poodle điệu đà"),
  dog("cho_con_rut_re", "Cún Rụt Rè", "chó con rụt rè, nói nhỏ"),
  dog("cho_vang", "Vàng Quen Quán", "chó ta vàng hiền, khách quen"),
];
