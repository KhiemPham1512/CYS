// Dàn khách. Phiên G8 sở hữu file này: đặt tên, thêm 6 khách đặc biệt; G7 chỉ đọc (tìm ảnh theo concept).
import type { Character } from "./types";

const cat = (
  id: string,
  name: string,
  concept: string,
  special = false
): Character => ({ id, name, species: "cat", special, concept, voice: "meow" });
const dog = (
  id: string,
  name: string,
  concept: string,
  special = false
): Character => ({ id, name, species: "dog", special, concept, voice: "woof" });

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
  dog("cho_pug", "Pug Ngái Ngủ", "chó pug mặt nhăn, ngái ngủ"),
  dog("cho_husky", "Husky Drama", "chó husky làm quá, hú"),
  dog("cho_poodle", "Poodle Điệu", "chó poodle điệu đà"),
  dog("cho_con_rut_re", "Cún Rụt Rè", "chó con rụt rè, nói nhỏ"),
  dog("cho_vang", "Vàng Quen Quán", "chó ta vàng hiền, khách quen"),

  // Khách đặc biệt: nhại người nổi tiếng, không mặt thật, không câu nguyên văn.
  dog(
    "cho_lai_van_sua",
    "Lại Văn Sữa",
    "chó già hiền mõm bạc (golden/labrador) đeo kính, thắt cà vạt, cầm thẻ câu hỏi như MC đố vui; nhại MC Lại Văn Sâm (Ai là triệu phú) hỏi chốt đáp án cuối cùng",
    true
  ),
  cat(
    "meo_quyen_miu",
    "Quyền Miu",
    "mèo lông cam mặt phúc hậu cầm micro, cạnh hai nút bấm hình trái tim; nhại MC Quyền Linh (Bạn muốn hẹn hò) làm ông mai, mời bấm nút",
    true
  ),
  cat(
    "meo_hoa_mi",
    "Họa Mi Lông Nâu",
    "mèo lông nâu dáng diva cầm micro, ngửa mặt hát, lông bay như có gió; nhại biệt danh họa mi tóc nâu của ca sĩ Mỹ Tâm",
    true
  ),
  dog(
    "cho_den_gau",
    "Đen Gâu",
    "chó lông đen (labrador đen hoặc chó ta) đội mũ len, ôm con cá to bằng hai tay; nhại ảnh MV Mang tiền về cho mẹ của rapper Đen Vâu, giọng chill",
    true
  ),
  cat(
    "meo_hoa_meowzy",
    "Hòa Meowzy",
    "mèo đội nón quai thao, khoác áo tứ thân, đeo kính và dây chuyền lấp lánh; nhại MV Bắc Bling (2025) của ca sĩ Hòa Minzy, quan họ pha hiện đại",
    true
  ),
  dog(
    "cho_truc_nhan",
    "Trúc Nhăn",
    "chó pug đeo kính tròn sặc sỡ, áo màu chói, dáng đang nhảy; nhại bài Sáng mắt chưa của ca sĩ Trúc Nhân",
    true
  ),
  dog(
    "cho_truong_gau",
    "Trường Gâu",
    "chó ta mặt ngộ, tai cụp, đeo kính đen, cầm micro, áo vest sặc sỡ; nhại danh hài/MC Trường Giang hay tự chê mình xấu, cà khịa vui, giọng Quảng Nam",
    true
  ),
];
