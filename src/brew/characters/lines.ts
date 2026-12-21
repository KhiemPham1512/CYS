// Thoại của khách theo id trong roster.ts. Câu "order" có `{mon}` để chèn đơn; mỗi câu ≤ 70 ký tự cho vừa bong bóng.
import type { Lines } from "./types";

/** Dùng khi một id chưa có thoại riêng. */
export const DEFAULT_LINES: Lines = {
  arrive: ["Chào em", "Quán còn mở hông em?"],
  order: ["Cho mình một {mon} nha", "Mình lấy {mon} nha em"],
  waitLong: ["Lâu vậy em?", "Sắp xong chưa em?"],
  happy: ["Cảm ơn nha", "Ngon nè"],
  wrong: ["Hình như sai rồi em", "Không phải món mình gọi"],
  leave: ["Thôi mình đi", "Lần sau ghé lại vậy"],
};

export const LINES: Record<string, Lines> = {
  meo_ngo: {
    arrive: ["Ủa... đây là quán trà hả?", "Mình đứng đây gọi được không?"],
    order: [
      "Cho mình xin một... {mon}. Đúng rồi, cái đó",
      "Mình muốn {mon}. Chắc vậy",
    ],
    waitLong: [
      "Mình vẫn đứng đây nè",
      "Có ai nhớ mình không?",
      "Ét ô ét, có ai thấy mình không?",
    ],
    happy: ["Ồ, ra là vậy. Cảm ơn nha", "Cái này của mình thật hả? Vui ghê"],
    wrong: ["Ủa, mình gọi cái này hả?", "Hình như... không phải cái này"],
    leave: ["Thôi mình đi đâu đó", "Mình quên mình vô đây làm gì rồi"],
  },
  meo_cau_co: {
    arrive: [
      "Hy vọng hôm nay làm nhanh",
      "Lại là quán này",
      "M nhìn cái chó gì? Làm lẹ đi",
    ],
    order: ["{mon}. Đừng để chị nhắc lại", "Một {mon}, làm cho đàng hoàng"],
    waitLong: [
      "Chị đứng đây năm phút rồi đó",
      "Chậm quá, quán khác xong lâu rồi",
      "Làm trà hay trồng trà vậy?",
    ],
    happy: ["Được. Lần này tạm chấp nhận", "Cũng không tệ"],
    wrong: ["Chị nói rõ ràng rồi mà", "Sai. Biết ngay mà"],
    leave: ["Chị đi quán khác", "Hết kiên nhẫn rồi, chào"],
  },
  meo_khoc_like: {
    arrive: ["Chào em, chị ổn, chị ổn mà", "Hôm nay hơi mệt nhưng không sao"],
    order: ["Cho chị {mon}, không gấp đâu", "Chị lấy {mon} nha, cứ từ từ"],
    waitLong: [
      "Không sao, chị chờ được mà",
      "Chị ổn... chỉ hơi khát thôi",
      "Chị vẫn cười nè, thấy không",
    ],
    happy: [
      "Trời ơi, em làm chị muốn khóc",
      "Cảm ơn em, chị ổn thật rồi",
      "Ly này chữa lành chị luôn",
    ],
    wrong: [
      "Không sao đâu, chị uống cũng được",
      "Sai chút xíu thôi mà, chị ổn",
    ],
    leave: ["Chị đi đây... chị ổn", "Không sao, chị về uống nước lọc"],
  },
  meo_bi_la: {
    arrive: ["Ai la gì đâu mà nhìn tui?", "Tui mới tới, chưa làm gì hết nha"],
    order: ["Tui gọi {mon}, ai nói gì kệ", "Cho tui {mon}. Tui có lý do"],
    waitLong: [
      "Tui đâu có giục, tui hỏi thôi",
      "Lâu thiệt chớ bộ, tui nói sai hả?",
    ],
    happy: ["Thấy chưa, tui đã nói mà", "Đúng ý tui, khỏi cãi"],
    wrong: [
      "Không phải lỗi tui nha",
      "Tui gọi khác mà, ai làm vậy?",
      "Check VAR đi, tui đâu gọi món này",
    ],
    leave: ["Tui đi, đừng có nói tui", "Thôi khỏi, tui không cãi nữa"],
  },
  meo_huh: {
    arrive: ["Huh?", "Huh? Quán mở rồi hả?"],
    order: ["Huh... {mon}?", "Cho tui {mon}. Huh, đúng không ta?"],
    waitLong: [
      "Huh? Còn chưa xong hả?",
      "Huh? Ly của tui đâu?",
      "Ủa alo? Huh?",
    ],
    happy: ["Huh! Ngon vậy luôn?", "Huh? Đúng y chang luôn", "Huh? 6... 7!"],
    wrong: ["Huh? Cái gì đây?", "Huh? Tui đâu gọi món này"],
    leave: ["Huh. Thôi về", "Huh? Tui đi đây"],
  },
  meo_chuoi: {
    arrive: ["Hôm nay buồn quá em ơi", "Chào em... chuối thật sự"],
    order: [
      "Cho anh {mon}, cho đời bớt chuối",
      "Một {mon} thôi, anh cần an ủi",
    ],
    waitLong: ["Chờ lâu càng buồn hơn", "Đời anh chuối, ly trà cũng chậm"],
    happy: ["Cảm ơn em, anh bớt buồn rồi", "Ly này ngọt hơn đời anh"],
    wrong: [
      "Sai luôn hả... đúng là ngày chuối",
      "Biết ngay, chuyện gì cũng hỏng",
    ],
    leave: [
      "Anh về ôm gối buồn tiếp",
      "Thôi, buồn thêm chút cũng được",
      "Chờ cho lắm, giờ còn cái nịt",
    ],
  },
  meo_nhech_mep: {
    arrive: ["Để xem hôm nay làm ăn sao", "Ồ, quán vẫn còn mở à"],
    order: ["{mon}. Làm được không đó?", "Thử làm {mon} cho chuẩn coi"],
    waitLong: ["Chậm vậy mà cũng đòi mở quán", "Đang tập pha hả em?"],
    happy: ["Hừm. Cũng biết làm đó chứ", "Lần này cho qua"],
    wrong: [
      "Đó, nói có sai đâu",
      "Sai thấy rõ luôn nha",
      "Sai món hả? Tới công chuyện rồi",
    ],
    leave: ["Đúng như dự đoán", "Đi đây, khỏi bàn thêm"],
  },
  meo_soc: {
    arrive: ["Trời! Quán đông vậy!", "Ủa! Đổi menu hả?"],
    order: ["Trời! Có {mon} hả? Lấy liền!", "Cho tui {mon}! Nhanh nha!"],
    waitLong: ["Trời đất! Sao lâu dữ vậy!", "Hả! Vẫn chưa xong luôn hả!"],
    happy: ["Trời ơi! Ngon dữ thần!", "Hả! Nhanh vậy luôn!", "Quá dữ! Quá dữ!"],
    wrong: ["Hả! Cái gì đây!", "Trời! Sai bét rồi!", "Ối dồi ôi! Món gì đây!"],
    leave: ["Sốc quá, tui về!", "Không chịu nổi, đi đây!"],
  },
  meo_beo: {
    arrive: ["Đói quá, có gì ăn được không?", "Chào em, anh lại tới nè"],
    order: [
      "{mon}, thêm topping càng nhiều càng tốt",
      "Cho anh {mon}. Ly to nha em",
    ],
    waitLong: [
      "Bụng anh kêu rồi nè",
      "Em ơi, anh đói xỉu tới nơi",
      "Anh xỉu ngang luôn rồi nè",
    ],
    happy: [
      "Ngon! Mai anh tới nữa",
      "Đã quá, giờ đi ngủ trưa",
      "Mlem mlem, ngon xỉu",
    ],
    wrong: ["Ủa, topping của anh đâu?", "Sai món rồi, mà thôi... cũng uống"],
    leave: ["Đói quá, anh đi ăn cơm", "Anh về ngủ cho đỡ đói"],
  },
  meo_sang_chanh: {
    arrive: ["Chị ghé ngang, nhanh giùm chị", "Quán cũng xinh đó"],
    order: [
      "Một {mon}, làm cho đẹp nha",
      "Chị lấy {mon}, chụp hình cho sang",
      "Cho chị {mon}, để chị flex chút",
    ],
    waitLong: ["Chị có hẹn đó em", "Đứng lâu nắng hư da chị"],
    happy: [
      "Xinh, đúng gu chị",
      "Ly này lên hình đẹp nè",
      "Ly này +1000 aura cho chị",
    ],
    wrong: ["Không phải gu chị", "Em làm lại, chị không vội đâu... thật ra có"],
    leave: ["Chị có lịch khác rồi", "Bye em, chị đi cà phê"],
  },
  meo_ha_mieng: {
    arrive: ["Pop! Chào mọi người!", "Pop pop! Tới rồi nè!"],
    order: ["Pop! Cho tui {mon}!", "{mon} nha! Pop!", "Pop! {mon}! 6... 7!"],
    waitLong: ["Pop... pop... lâu ghê", "Tui pop mỏi miệng rồi nè"],
    happy: ["Pop pop! Ngon quá!", "Pop! Cảm ơn nha!"],
    wrong: ["Pop? Món gì lạ vậy?", "Ơ, không phải món tui, pop"],
    leave: ["Pop! Tui đi chơi tiếp!", "Pop... thôi về"],
  },
  meo_doi: {
    arrive: ["...", "Hừ."],
    order: ["{mon}. Không nói nữa", "...{mon}."],
    waitLong: ["Không thèm hỏi luôn", "Hừ. Ai thèm chờ", "Khum thèm chờ nữa"],
    happy: ["Hừ... cũng được", "Tạm hết giận"],
    wrong: ["Giận rồi đó", "Biết ngay mà. Hừ"],
    leave: ["Không thèm nữa", "Hừ. Về"],
  },
  cho_shiba_ngo: {
    arrive: [
      "Ê, chào em",
      "Quán này nhìn lạ ta",
      "M nhìn cái chó gì? Ờ, chó thật",
    ],
    order: ["Cho anh {mon}, làm đại đi", "Anh lấy {mon}, nghe ngon ngon"],
    waitLong: [
      "Lâu dữ vậy em?",
      "Anh ngồi muốn ngủ luôn",
      "Chờ bao lâu rồi? 6... 7 phút",
    ],
    happy: ["Ủa, ngon thiệt ta", "Ok luôn, cảm ơn em"],
    wrong: ["Ủa? Cái này là cái gì?", "Hình như lộn món rồi đó"],
    leave: ["Thôi anh đi dạo", "Đi đây, mai tính"],
  },
  cho_shiba_than: {
    arrive: ["Đi làm mệt quá trời", "Haizz, lại một ngày dài"],
    order: ["Cho anh {mon}, đời mệt quá", "Một {mon} thôi, anh còn họp nữa"],
    waitLong: ["Haizz, chờ cũng mệt", "Sao cái gì cũng chậm vậy trời"],
    happy: [
      "Cảm ơn em, ngày đỡ tệ rồi",
      "Uống cái này mới sống nổi",
      "Ngon hết nước chấm luôn em",
    ],
    wrong: ["Haizz, sai luôn", "Ngày gì đâu, ly cũng sai"],
    leave: ["Thôi về họp tiếp, haizz", "Mệt quá, anh đi đây"],
  },
  cho_corgi: {
    arrive: [
      "Chào em! Hôm nay vui ghê!",
      "Tới rồi nè!",
      "Gét gô! Hôm nay uống gì ta!",
    ],
    order: ["Cho chị {mon} nha!", "{mon} nha em, cảm ơn trước!"],
    waitLong: ["Chị lắc mông chờ nè", "Vẫn vui, nhưng hơi đói rồi"],
    happy: [
      "Yeah! Ngon quá trời!",
      "Em giỏi ghê, cảm ơn nha!",
      "Đỉnh nóc, kịch trần, bay phấp phới!",
    ],
    wrong: ["Ơ, hình như nhầm rồi em", "Không phải món chị, nhưng thơm ghê"],
    leave: ["Chị đi chơi tiếp nha!", "Bye bye! Lần sau ghé!"],
  },
  cho_pug: {
    arrive: [
      "Ưm... chào em",
      "Mới ngủ dậy, cho xin ly trà",
      "Báo thủ của quán tới rồi nè",
    ],
    order: ["Cho anh {mon}... cho tỉnh ngủ", "{mon}... nhiều đá nha"],
    waitLong: ["Anh ngủ gật mất...", "Zzz... xong chưa em?"],
    happy: ["Ưm... ngon. Tỉnh rồi", "Cảm ơn em... anh về ngủ tiếp"],
    wrong: ["Ưm? Cái này lạ quá", "Anh buồn ngủ nhưng biết sai nha"],
    leave: ["Thôi về ngủ", "Zzz... đi đây"],
  },
  cho_husky: {
    arrive: ["Auuuu! Anh tới rồi đây!", "Cả thế giới ơi, anh tới quán!"],
    order: [
      "Anh cần {mon}! Gấp! Ngay bây giờ!",
      "{mon}! Không có là anh hú đó!",
    ],
    waitLong: [
      "Auuu! Anh sắp xỉu vì chờ!",
      "Lâu quá! Đời anh tàn rồi!",
      "Anh chờ cả thế kỷ rồi đó!",
    ],
    happy: ["Auuu! Ly đẹp nhất đời anh!", "Anh hạnh phúc muốn khóc!"],
    wrong: [
      "Không! Sao lại là món này!",
      "Auuu! Anh bị phản bội rồi!",
      "Ét ô ét! Sai món rồi!",
    ],
    leave: ["Vĩnh biệt quán này! Auuu!", "Anh đi đây, đừng níu kéo!"],
  },
  cho_poodle: {
    arrive: ["Chào em nha, quán xinh ghê", "Chị mới làm tóc, thấy đẹp không?"],
    order: ["Chị lấy {mon}, làm xinh xinh nha", "Cho chị {mon}, ít ngọt thôi"],
    waitLong: ["Chờ lâu xẹp tóc chị rồi", "Em ơi, nhanh nhanh giùm chị"],
    happy: [
      "Xinh y như chị luôn",
      "Cảm ơn em, dễ thương ghê",
      "U là trời, xinh xỉu",
    ],
    wrong: ["Ơ, không phải món chị gọi", "Sai rồi em, không xinh nữa"],
    leave: ["Chị đi làm nail đây", "Thôi chị đi, bye em"],
  },
  cho_con_rut_re: {
    arrive: ["D... dạ, chào anh chị", "Em vô được không ạ?"],
    order: ["Dạ... cho em {mon} ạ", "Em xin {mon}... nếu được ạ"],
    waitLong: ["Dạ... em đợi được ạ", "Em không giục đâu ạ..."],
    happy: ["Dạ... ngon quá ạ. Cảm ơn ạ", "Em cảm ơn nhiều lắm ạ"],
    wrong: ["Dạ... hình như không phải ạ", "Dạ, em gọi món khác ạ..."],
    leave: ["Dạ... em xin phép về ạ", "Em đi ạ... xin lỗi ạ"],
  },
  cho_vang: {
    arrive: [
      "Chào cả quán, như mọi hôm nha",
      "Anh lại ghé nè",
      "Chill guy quen quán tới rồi đây",
    ],
    order: ["Như cũ: {mon}", "Hôm nay đổi gió, lấy {mon}"],
    waitLong: ["Quen quán nên anh chờ được", "Hôm nay đông hả em?"],
    happy: ["Chuẩn vị luôn, cảm ơn em", "Vẫn ngon như mọi hôm"],
    wrong: ["Ủa, hôm nay pha khác hả?", "Không phải món quen của anh rồi"],
    leave: ["Thôi mai anh ghé lại", "Anh đi, nhớ giữ chỗ cho anh"],
  },

  cho_lai_van_sua: {
    arrive: [
      "Xin chào, chương trình hôm nay bắt đầu",
      "Chào em, mình vào câu hỏi đầu tiên nhé",
    ],
    order: [
      "Câu hỏi số một: em làm được {mon} không?",
      "Anh chọn phương án {mon}. Anh chốt",
    ],
    waitLong: [
      "Em muốn gọi điện hỏi người thân không?",
      "Thời gian sắp hết rồi đó em",
      "Anh bỏ giùm em hai phương án sai nhé?",
    ],
    happy: [
      "Chính xác! Em qua câu hỏi này",
      "Hoàn toàn đúng. Xin chúc mừng em",
    ],
    wrong: [
      "Ly này là đáp án cuối cùng của em à?",
      "Rất tiếc, đó không phải đáp án đúng",
    ],
    leave: ["Anh xin dừng cuộc chơi tại đây", "Hẹn em ở chương trình tuần sau"],
  },
  meo_quyen_miu: {
    arrive: [
      "Hôm nay anh làm ông mai cho ly trà nè",
      "Chào em, anh tới se duyên đây",
    ],
    order: [
      "Mai mối giùm anh với {mon} nha",
      "Anh với {mon} có duyên, em làm giùm",
    ],
    waitLong: [
      "Chờ vầy chắc anh không bấm nút đâu",
      "Duyên tới chậm quá em ơi",
    ],
    happy: [
      "Bấm nút! Anh với ly này thành đôi",
      "Đúng gu anh, cảm ơn em nhiều",
    ],
    wrong: ["Ly này với anh không hợp rồi", "Chưa hợp đâu, làm lại giùm anh"],
    leave: ["Duyên chưa tới, anh về nha", "Hôm nay không ai bấm nút, buồn ghê"],
  },
  meo_hoa_mi: {
    arrive: [
      "Chào cả nhà, họa mi tới quán nè",
      "Chị ghé lấy giọng trước giờ diễn",
    ],
    order: ["Cho chị {mon} để giữ giọng nha", "Ước gì có {mon} ngay lúc này"],
    waitLong: [
      "Ước gì em pha nhanh hơn chút",
      "Chị hát xong nửa bài rồi đó em",
    ],
    happy: [
      "Ngon quá, chị lên nốt cao được rồi",
      "Cảm ơn em, tối nay chị hát hay",
    ],
    wrong: ["Sai món rồi, đúng cũng thành sai", "Ly này lạc tông rồi em ơi"],
    leave: [
      "Chị đi tập hát, hẹn em lần sau",
      "Thôi chị bay sang cành khác hót",
    ],
  },
  cho_den_gau: {
    arrive: [
      "Trời đẹp, ghé quán ngồi cho chill",
      "Đi làm cả ngày, giờ mới được nghỉ",
    ],
    order: [
      "Cho anh {mon}, mang về cho mẹ nữa",
      "Một {mon} thôi, đời cần gì nhiều",
    ],
    waitLong: ["Chờ hơi lâu nhưng vẫn chill", "Ôm con cá nãy giờ mỏi tay rồi"],
    happy: ["Ly này chill phết, cảm ơn em", "Mang trà về cho mẹ, mẹ khen ngon"],
    wrong: ["Ơ, ly này không phải của anh", "Lệch nhịp rồi, làm lại giùm anh"],
    leave: [
      "Anh theo lối nhỏ về nhà đây",
      "Đi theo bóng mặt trời thôi, chào em",
    ],
  },
  meo_hoa_meowzy: {
    arrive: ["Mời anh mời chị, em tới rồi nè", "Quán mình hôm nay bling ghê"],
    order: ["Cho em {mon}, thêm tí bling nha", "Người ơi, em gọi {mon} nhé"],
    waitLong: [
      "Người ơi, người pha nhanh lên nhé",
      "Em chờ mỏi cả nón quai thao rồi",
    ],
    happy: [
      "Ly này bling bling luôn, cảm ơn nha",
      "Ngon quá, em về khoe cả xóm",
    ],
    wrong: [
      "Ơ, không phải món em gọi đâu ạ",
      "Sai rồi, xem lại tem giúp em",
      "Ối dồi ôi, nhầm món rồi người ơi",
    ],
    leave: ["Người ở đừng buồn, em về đây", "Em về quê, hẹn mùa hội sau"],
  },
  cho_truc_nhan: {
    arrive: ["Chào em, mở nhạc lên đi", "Anh tới rồi, mắt sáng rực nè"],
    order: ["Cho anh {mon}, làm anh sáng mắt", "Anh nói gọn thôi: {mon} nha"],
    waitLong: [
      "Đợi hoài, mắt anh díp lại rồi",
      "Có không giữ là mất khách đó nha",
    ],
    happy: [
      "Sáng mắt chưa? Ly này đẹp quá trời",
      "Đúng món luôn, anh nhảy một bài",
    ],
    wrong: [
      "Sáng mắt ra em, ly này sai rồi",
      "Nhìn lại tem đi em, lộn món rồi",
    ],
    leave: ["Mất rồi thì đừng tìm anh nha", "Anh đi đây, đừng gọi anh lại"],
  },
  cho_truong_gau: {
    arrive: [
      "Xấu mà có duyên, tui tới rồi nè",
      "Chào cả quán, nhìn tui đừng cười nha",
      "M nhìn cái chó gì? Chó đẹp trai nè",
    ],
    order: [
      "Cho tui {mon}, tui xấu chớ trả tiền đủ",
      "Một {mon} nha, khỏi nhìn mặt tui",
    ],
    waitLong: ["Răng lâu rứa em?", "Chờ lâu tới mức tui đẹp trai lên rồi"],
    happy: [
      "Ngon! Tui thua người ta đủ thứ, trừ ly ni",
      "Đúng món, tui cười hở hết răng luôn",
    ],
    wrong: ["Ủa, ly ni của ai rứa?", "Sai rồi em, tui xấu chớ tui không mù"],
    leave: [
      "Thôi tui về, buồn là mặt càng xấu",
      "Đi mô cũng được, miễn khỏi chờ",
    ],
  },
};
