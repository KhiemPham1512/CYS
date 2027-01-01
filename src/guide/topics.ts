// Hướng dẫn: phần dễ chỉ giới thiệu một trang; chỗ khó dùng thì vài trang lật qua lại, mỗi trang một hoạt cảnh chạy lặp.
// `qty` để test đối chiếu với parseQty, hướng dẫn không nói sai cách gõ. Tên món đều hư cấu (repo công khai).
import type { GuideVideoKey } from "./videos";

type QtyCheck = {
  caseSize: number | null;
  byPercent?: boolean;
  units?: { name: string; size: number }[];
  value: number;
};
export type GuideExample = { input: string; meaning: string; qty?: QtyCheck };
// type: gõ từng ký tự vào ô rồi hiện kết quả. tap: vòng sáng bấm vào ô thứ `target`.
export type GuideDemo =
  | {
      kind: "type";
      title: string;
      meta: string;
      input: string;
      result: string;
      error?: boolean;
      qty?: QtyCheck;
    }
  | { kind: "tap"; items: string[]; target: number; row?: boolean };
export type GuidePage = {
  heading: string;
  text: string;
  demo?: GuideDemo;
  video?: GuideVideoKey; // clip quay màn hình thật, thay cho hoạt cảnh
  examples?: GuideExample[];
};
export type GuideTopic = { id: string; title: string; pages: GuidePage[] };

export const GUIDE_SECTIONS: { title: string; topics: GuideTopic[] }[] = [
  {
    title: "Giới thiệu nhanh",
    topics: [
      {
        id: "start",
        title: "Các tab của app",
        pages: [
          {
            heading: "Thanh dưới cùng",
            text: "Tồn kho là trang chủ, Ghi dùng để ghi hàng lấy ra pha chế, nút giữa mở bảng Chức năng (Đặt hàng, Nhận hàng, Hàng thiếu, Đọc ảnh đơn, Kiểm kho, Hạn dùng, Xuất ảnh, Công thức), Danh mục là danh sách món, Menu để đổi tên, chủ đề và đăng xuất. Mất mạng thì có thanh đỏ trên cùng và chưa lưu được gì.",
            demo: {
              kind: "tap",
              items: ["Tồn kho", "Ghi dùng", "Chức năng", "Danh mục", "Menu"],
              target: 2,
              row: true,
            },
          },
        ],
      },
      {
        id: "stock",
        title: "Tồn kho",
        pages: [
          {
            heading: "Ba ô lọc",
            text: "Chưa kiểm, Quá hạn, Đang về: bấm một ô để chỉ xem các món đó, bấm lại để bỏ lọc. Bấm vào món để xem Lô hoặc báo hàng hư trả nhà cung cấp. Nút ? cạnh logo mở lại bảng này.",
            demo: {
              kind: "tap",
              items: ["3 Chưa kiểm", "1 Quá hạn", "5 Đang về"],
              target: 0,
              row: true,
            },
          },
        ],
      },
      {
        id: "use",
        title: "Ghi dùng và Bàn giao ca",
        pages: [
          {
            heading: "Ghi nhanh",
            text: "Bấm − để trừ 1, lưu ngay. Số lớn thì gõ vào ô (gõ được 1T+3) rồi bấm Lưu. Nút tin nhắn cạnh ô Tìm món mở Bàn giao ca: hàng cả quán đã ghi dùng và lời nhắn cho ca sau.",
            video: "use",
          },
          {
            heading: "Ghi nhầm",
            text: "Bấm + để trả lại 1 từ lần trừ gần nhất của chính mình hôm nay, kể cả sau khi đã Kiểm kho. Nhầm số lớn hoặc nhầm của người khác thì báo Quản trị quán: trên web, Trang Quản trị → Nhật ký → menu ở dòng Ghi dùng → Sửa số lượng hoặc Hủy lần ghi này. Chỉ sửa được trong ngày.",
            demo: {
              kind: "tap",
              items: ["Sửa số lượng", "Hủy lần ghi này"],
              target: 0,
            },
          },
        ],
      },
      {
        id: "expiry",
        title: "Hạn dùng",
        pages: [
          {
            heading: "Ba tab",
            text: "Hết hạn, Gần hết, Đang dùng. Mỗi dòng ghi ngày bắt đầu tính (NSX, Vào kho hoặc Khui) → ngày hết và số ngày còn lại.",
          },
        ],
      },
      {
        id: "export",
        title: "Xuất ảnh",
        pages: [
          {
            heading: "Tờ gửi nhà cung cấp",
            text: 'Chọn tab Đặt hàng hoặc Tồn kho (dự tính, gồm hàng đang về), gõ Người đặt hàng. Nút Xuất lưu ảnh của mọi Nhóm một lần; muốn một Nhóm thì Xem trước rồi Lưu ảnh. Trên trình duyệt điện thoại: bấm Lưu ảnh rồi chọn "Lưu hình ảnh" (hoặc chạm giữ ảnh).',
            video: "export",
          },
          {
            heading: "Phiếu trà",
            text: "Tab Trà làm hai tờ mỗi ngày. Xuất trà: cả hai ca có Ghi dùng thì app tự điền; thiếu thì chọn ca, bấm − +, gõ hoặc chọn Ngày sản xuất (bắt buộc) rồi Lưu (sửa được hôm nay và hôm qua). Lưu rồi vẫn cộng trừ theo Ghi dùng mới. Kiểm kho thiếu thì điền vào Ca 3 nếu Ca 1+2 có Ghi dùng trà. Số gõ tay không trừ Tồn kho. Tồn trà: Kiểm kho đủ trà rồi mới làm được ảnh.",
          },
        ],
      },
      {
        id: "recipes",
        title: "Công thức",
        pages: [
          {
            heading: "Sổ công thức",
            text: "Chọn món, rồi chọn Size, độ đường, độ đá: các bước pha đổi theo lựa chọn. Bật topping gọi thêm để thấy bước múc topping. Ô tìm không cần gõ dấu.",
          },
        ],
      },
    ],
  },
  {
    title: "Gõ cho đúng",
    topics: [
      {
        id: "qty",
        title: "Gõ số lượng",
        pages: [
          {
            heading: "Số thường",
            text: "Gõ số theo Đơn vị tính ghi dưới tên món. Số lẻ dùng dấu phẩy hoặc dấu chấm.",
            demo: {
              kind: "type",
              title: "Sữa tươi",
              meta: "Đơn vị tính: Hộp",
              input: "2,5",
              result: "Đã đếm: 2,5 hộp",
              qty: { caseSize: null, value: 2.5 },
            },
          },
          {
            heading: "Món tính theo thùng",
            text: "Món có Quy cách thùng thì gõ T cho thùng, cộng số lẻ bằng dấu +. App tự đổi ra đơn vị và hiện kết quả ngay dưới ô.",
            demo: {
              kind: "type",
              title: "Trà xanh",
              meta: "Đơn vị tính: Gói · Quy cách thùng: 12",
              input: "1T+3",
              result: "= 15 gói",
              qty: { caseSize: 12, value: 15 },
            },
            examples: [
              {
                input: "2T",
                meaning: "2 thùng (thùng 12 → 24)",
                qty: { caseSize: 12, value: 24 },
              },
              {
                input: "1T+28",
                meaning:
                  'món ghi "Thùng và … đếm riêng": 1 thùng 28 bịch, không quy đổi',
                qty: { caseSize: 1000, value: 1028 },
              },
            ],
          },
          {
            heading: "Đơn vị khác (kg, cây…)",
            text: "Món có Đơn vị khác (ghi dưới ô nhập, vd 1 bao = 10 kg) thì gõ số kèm tên đơn vị; app tự đổi ra Đơn vị tính. Cộng với thùng hay số thường bằng dấu +.",
            demo: {
              kind: "type",
              title: "Trà mẫu",
              meta: "Đơn vị tính: Bao · 1 bao = 10 kg",
              input: "2,5kg",
              result: "= 0,25 bao",
              qty: {
                caseSize: null,
                units: [{ name: "kg", size: 10 }],
                value: 0.25,
              },
            },
            examples: [
              {
                input: "1T+4 cây",
                meaning: "1 thùng và 4 cây (1 thùng = 20 cây)",
                qty: {
                  caseSize: 1,
                  units: [{ name: "Cây", size: 20 }],
                  value: 1.2,
                },
              },
            ],
          },
          {
            heading: "Món ghi theo %",
            text: 'Món ghi "Ghi theo %" thì chai đang dở gõ bằng %, số nguyên là chai còn nguyên.',
            demo: {
              kind: "type",
              title: "Siro dâu",
              meta: "Đơn vị tính: Chai · Ghi theo %",
              input: "2+95%",
              result: "= 2 chai nguyên + 95% chai",
              qty: { caseSize: null, byPercent: true, value: 2.95 },
            },
            examples: [
              {
                input: "50%",
                meaning: "nửa chai",
                qty: { caseSize: null, byPercent: true, value: 0.5 },
              },
              {
                input: "3(1:95%)",
                meaning: "kiểu tờ giấy: 3 chai, 1 chai còn 95%",
                qty: { caseSize: null, byPercent: true, value: 2.95 },
              },
            ],
          },
        ],
      },
      {
        id: "date",
        title: "Gõ ngày",
        pages: [
          {
            heading: "Gõ ngắn",
            text: "Chỉ cần gõ ngày, hoặc ngày/tháng. App lấy ngày gần nhất đã qua và hiện ngày đầy đủ dưới ô, nhìn lại trước khi Lưu.",
            demo: {
              kind: "type",
              title: "Ngày sản xuất",
              meta: "Hôm nay 09/12/2026",
              input: "28",
              result: "Ngày sản xuất: 28/11/2026",
            },
            examples: [
              { input: "28/10", meaning: "28/10 gần nhất đã qua" },
              { input: "28/10/26", meaning: "28/10/2026" },
            ],
          },
          {
            heading: "Không nhận ngày tương lai",
            text: "Ngày sản xuất không thể sau hôm nay, nên ngày/tháng chưa tới năm nay sẽ tính là năm ngoái.",
            demo: {
              kind: "type",
              title: "Ngày sản xuất",
              meta: "Hôm nay 05/12/2026",
              input: "28/12",
              result: "Ngày sản xuất: 28/12/2025",
            },
          },
        ],
      },
    ],
  },
  {
    title: "Kho",
    topics: [
      {
        id: "count",
        title: "Kiểm kho",
        pages: [
          {
            heading: "Đếm từng món",
            text: "Bấm món, gõ số đếm được rồi Xong; món không đếm thì bỏ trống, đừng gõ 0. Đếm xong bấm Lưu: app liệt kê các món lệch so với sổ. Nhãn Chưa kiểm là món chưa được đếm kể từ 7h sáng hôm nay.",
            video: "count",
          },
          {
            heading: "Gõ sai thì sao",
            text: "Ô gõ sai hiện chữ đỏ dưới món và trên nút Lưu. Bấm dòng đỏ để nhảy tới món đó sửa; còn ô sai thì chưa lưu được.",
            demo: {
              kind: "type",
              title: "Trà xanh",
              meta: "Quy cách thùng: 12",
              input: "1T+",
              result: "Số lượng không hợp lệ",
              error: true,
            },
          },
          {
            heading: "Số gõ dở được giữ",
            text: 'Thoát ra giữa chừng không mất số. Mở lại sẽ thấy dòng "Có số gõ dở chưa lưu"; bấm dòng đó nếu muốn xóa hết làm lại. Muốn xem lại các món lệch lần trước thì bấm nút đồng hồ cạnh ô Tìm món.',
            demo: {
              kind: "tap",
              items: ["Có số gõ dở chưa lưu · Xóa hết", "Lưu"],
              target: 1,
            },
          },
        ],
      },
      {
        id: "lots",
        title: "Lô, hàng hư, Đang dùng",
        pages: [
          {
            heading: "Lô là gì",
            text: 'Hàng nhận với Ngày sản xuất khác nhau thành Lô riêng để tính hạn đúng từng phần. Hàng chưa ghi ngày nằm ở "Chưa có Ngày sản xuất".',
            demo: {
              kind: "tap",
              items: [
                "NSX 20/11: 12 gói",
                "NSX 01/12: 24 gói",
                "Chưa có NSX: 3 gói",
              ],
              target: 2,
            },
          },
          {
            heading: "Ghi ngày cho Lô",
            text: "Tồn kho → bấm món → Ngày sản xuất: chọn Lô chưa có ngày, gõ số lượng mang ngày đó rồi gõ ngày, xem ngày đầy đủ dưới ô rồi Lưu. Phần còn lại vẫn ở Lô cũ; trùng ngày với Lô đang có thì app gộp lại.",
            video: "mfg",
          },
          {
            heading: "Trả hàng hư",
            text: "Hàng đã vào kho mới thấy hư thì trả nhà cung cấp: Tồn kho → bấm món → Hàng hư, chọn đúng Lô bị hư, gõ số, chọn hoặc gõ lý do rồi bấm Trả nhà cung cấp. Lô đó giảm, số này vào Hàng thiếu chờ nhà cung cấp bù.",
            demo: {
              kind: "tap",
              items: ["Vào kho 07/12: 28 ly", "Vào kho 08/12: 8 ly"],
              target: 1,
            },
          },
          {
            heading: "Đang dùng",
            text: "Món có hạn sau khui dài tự vào Đang dùng khi ghi dùng. Hạn dùng → tab Đang dùng nhắc ngày phải bỏ; dùng hết thì bấm Hết.",
            demo: {
              kind: "tap",
              items: ["Siro dâu · Khui 05/12 → 19/12", "Hết"],
              target: 1,
              row: true,
            },
          },
        ],
      },
    ],
  },
  {
    title: "Đơn hàng",
    topics: [
      {
        id: "order",
        title: "Đặt → Nhận → Thiếu",
        pages: [
          {
            heading: "Đặt hàng",
            text: "Chọn Nhóm nhà cung cấp ở trên, bấm món và gõ số cần đặt (gõ được 2T); số tự lưu nháp. Nút AI ở góc dưới đề xuất số đủ dùng cho nhịp 2 ngày đặt 1 lần, bấm sau khi Kiểm kho; ngày không đặt thì báo kỳ tới, xem được cả mai và ngày kia. Áp dụng tất cả chỉ điền số hôm nay vào nháp, vẫn sửa được từng món. Đặt xong với nhà cung cấp thì bấm Đặt hàng ở dưới và xác nhận: đơn khóa lại, không sửa được nữa, các món thành Hàng đang về.",
            video: "order",
          },
          {
            heading: "Nhận hàng",
            text: "Bấm từng món: giao thiếu hay có hàng hư thì gõ Số hàng thiếu và chọn hoặc gõ lý do; món theo dõi Ngày sản xuất phải gõ ngày. Xong hết thì bấm Nhận hàng cho cả Nhóm và xác nhận. Nhận nhầm thì Gỡ nhận hàng.",
            video: "receive",
          },
          {
            heading: "Ngày trên đơn",
            text: 'Ngày trên đơn (tab "Đơn ngày 11/12") là ngày bấm Đặt hàng, KHÔNG phải ngày hàng về. Ảnh Xuất in ngày xuất ảnh, nên kiểm kho, đặt hàng và gửi ảnh trong cùng tối thì trùng ngày đặt. Ví dụ tối 11/12 đặt hàng: ảnh và tab Nhận hàng đều ghi 11/12, hàng về hôm sau hay hôm sau nữa vẫn nhận ở tab Đơn ngày 11/12. Nhận đơn ngày cũ trước. Hôm nào đặt cả sáng lẫn tối thì đơn tối ghi "11/12 tối".',
          },
          {
            heading: "Hàng thiếu",
            text: "Phần giao thiếu và hàng hư đã trả nằm ở Hàng thiếu, chờ nhà cung cấp bù. Bù tới thì bấm Nhận bù ngay tại đó.",
            demo: {
              kind: "tap",
              items: ["Trà xanh · chờ 6 gói", "Nhận bù"],
              target: 1,
            },
          },
        ],
      },
      {
        id: "readOrder",
        title: "Đọc ảnh đơn",
        pages: [
          {
            heading: "Chụp và đọc",
            text: "Chọn tối đa 6 ảnh phiếu giao (nên cắt bớt số điện thoại, địa chỉ, giá) rồi bấm Đọc ảnh và đối chiếu, chờ vài giây. App so từng dòng với đơn đã đặt và chỉ ra chỗ chưa khớp; kết quả chỉ để tham khảo, đơn đã đặt không bị sửa.",
            video: "read-order",
          },
          {
            heading: "Tên lạ",
            text: 'Tên trên phiếu chưa biết là món nào thì chọn món gợi ý hoặc "Món khác…". App nhớ cho lần sau; khớp nhầm thì bấm Sửa.',
            demo: {
              kind: "tap",
              items: ["→ Trà xanh", "Món khác…"],
              target: 0,
            },
          },
        ],
      },
    ],
  },
  {
    title: "Danh mục",
    topics: [
      {
        id: "item",
        title: "Thông tin món",
        pages: [
          {
            heading: "Quy cách thùng",
            text: "Số đơn vị trong một thùng. Để trống nếu món không tính theo thùng; có số này thì mới gõ được T.",
            demo: {
              kind: "type",
              title: "Quy cách thùng",
              meta: "Trà xanh · Đơn vị tính: Gói",
              input: "12",
              result: "Gõ 1T = 12 gói",
            },
          },
          {
            heading: "Các hạn",
            text: "Thời hạn sử dụng tính từ Ngày sản xuất; Hạn kể từ ngày nhập tính từ ngày vào kho; có cả hai thì app lấy ngày hết sớm hơn. Hạn sau khui/rã đông bật được Theo dõi Đang dùng (mặc định bật khi trên 7 ngày).",
          },
          {
            heading: "Các công tắc",
            text: "Theo dõi Ngày sản xuất: bắt gõ ngày khi nhận hàng. Ghi theo %: gõ chai dở bằng %. Không cần kiểm kho: món ngừng bán vẫn hiện nhưng không tính vào Chưa kiểm.",
            demo: {
              kind: "tap",
              items: [
                "Theo dõi Ngày sản xuất",
                "Ghi theo %",
                "Không cần kiểm kho",
              ],
              target: 1,
            },
          },
        ],
      },
    ],
  },
];

export const ALL_TOPICS: GuideTopic[] = GUIDE_SECTIONS.flatMap((s) => s.topics);
