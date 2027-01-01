# CYS — Quản lý kho

Theo dõi nguyên vật liệu của quán đồ uống: còn bao nhiêu, đã dùng gì, cần đặt gì.

## Ngôn ngữ

**Chi nhánh**:
Một quán có kho riêng; mọi số liệu kho thuộc về đúng một Chi nhánh. Chi nhánh mới do Quản trị cấp cao tạo bằng cách chép từ một Chi nhánh mẫu: chép Nhóm, Danh mục, dữ liệu in của chúng và Tên nhà cung cấp; không chép chữ tiêu đề tờ xuất ảnh, tồn kho, Đơn đặt hàng, Nhận hàng hay Nhật ký thay đổi. Một Chi nhánh là Chi nhánh gốc; mọi Chi nhánh khác theo Danh mục của Chi nhánh gốc (ADR 0003).
_Tránh_: cửa hàng, store, điểm bán

**Quán Mẫu**:
Chi nhánh chứa dữ liệu thử, đánh dấu `is_sample`. Chỉ người của chính quán đó và Quản trị cấp cao được bật quyền xem riêng mới thấy; không bao giờ tính vào Tổng quan hay So các quán.
_Tránh_: nhầm với Chi nhánh mẫu (Chi nhánh nguồn để chép khi tạo Chi nhánh mới)

**Ca**:
Một trong 3 khung giờ làm việc trong ngày của một Chi nhánh (Ca 1, Ca 2, Ca 3), theo giờ Việt Nam, không qua nửa đêm; ca sau không bắt đầu trước khi ca trước kết thúc. Giờ ca riêng từng Chi nhánh, chỉ Quản trị cấp cao sửa; Chi nhánh mới nhận 8h–12h, 12h–17h, 17h–23h. Dùng để gắn tên ca vào thông báo và chọn lúc gửi.
_Tránh_: kíp, lượt, shift

**Nguyên vật liệu**:
Một loại hàng quán dùng để pha chế hoặc đóng gói, thuộc một Nhóm và có một Đơn vị tính.
_Tránh_: sản phẩm, hàng hóa, item

**Nhóm**:
Cách phân loại Nguyên vật liệu (ví dụ: Đóng gói, Thạch & Topping, Trà & Nước pha chế, NVL pha chế).
_Tránh_: danh mục con, category

**Danh mục**:
Toàn bộ Nguyên vật liệu mà một Chi nhánh quản lý. Chỉ sửa ở Chi nhánh gốc: mọi thêm/sửa/ẩn/sắp xếp Nhóm, món (kèm dữ liệu in) và Tên nhà cung cấp tự sang các Chi nhánh khác, nơi Danh mục chỉ đọc.
_Tránh_: catalog, master data

**Đơn vị tính**:
Đơn vị dùng để đếm một Nguyên vật liệu (Thùng, Bao, Hộp, Kg…); mỗi Nguyên vật liệu có đúng một Đơn vị tính.
_Tránh_: ĐVT, unit

**Đơn vị phụ**:
Đơn vị khác của cùng một Nguyên vật liệu, quy đổi cố định ra Đơn vị tính (vd 1 Bao = 10 kg, 1 Thùng = 20 Cây); Quản trị khai trong Danh mục, tối đa 3. Người dùng gõ số kèm tên đơn vị ("2,5kg", "1T+4 cây") ở mọi ô số lượng; tồn vẫn lưu theo Đơn vị tính.
_Tránh_: đơn vị quy đổi, unit phụ

**Tồn kho thực tế**:
Số lượng đang thật sự có trong kho của một Nguyên vật liệu tại một Chi nhánh.
_Tránh_: tồn, stock, số dư

**Ngày sản xuất**:
Ngày sản xuất in trên hàng, do Người dùng nhập tay khi nhận hàng; bắt buộc với Nguyên vật liệu được đánh dấu theo dõi Ngày sản xuất hoặc có Thời hạn sử dụng tính theo ngày. Món hạn theo tháng để trống vẫn nhận được, hộp xác nhận nêu tên món chưa ghi.
_Tránh_: NSX, hạn sử dụng (khi ý nói ngày in trên bao bì)

**Thời hạn sử dụng**:
Khoảng thời gian một Nguyên vật liệu dùng được kể từ Ngày sản xuất, ghi bằng ngày hoặc tháng đúng như trên bảng hạn (không quy đổi); ngày hết hạn của một Lô = Ngày sản xuất + Thời hạn sử dụng (tháng tính theo lịch; hạn theo ngày tính cả ngày sản xuất, ví dụ 30 ngày từ 18/11 dùng được đến hết 17/12).
_Tránh_: HSD, shelf life

**Bảo quản**:
Thông tin tra cứu của một Nguyên vật liệu theo tài liệu pha chế của quán: lượng dùng, ghi chú, và thời gian dùng được khi Đã khui / Chưa khui ở Nhiệt độ thường (22°C) / Tủ mát (0–6°C) / Tủ đông (−18°C), ghi bằng chữ đúng như tài liệu (vd. "06 ngày kể từ ngày sản xuất"). Chỉ để xem: không tự tính hạn; hạn trong app vẫn theo Thời hạn sử dụng và hạn sau khui của món (hạn sau khui đặt theo nơi quán thật sự cất món). Mọi người xem ở Danh mục (chạm vào món); chỉ Quản trị quán sửa, trong form món ở Trang Quản trị; Danh mục trong App tồn kho chỉ để xem.
_Tránh_: cách cất, HSD

**Mini game**:
Học nghiệp vụ qua trò chơi, không ghi gì lên máy chủ. Hai phần: **đố vui bật lên** khi mở app (câu hỏi chọn 1 trong 4 đáp án sinh từ Bảo quản của các món đang hiện; tối đa 5 lần mỗi ngày cho mỗi người trên một máy, cách nhau ít nhất 20 phút, mỗi lần tối đa 3 câu, bỏ qua được) và mục **Mini game** trong bảng Chức năng mở game pha chế **Pha Lẹ Kẻo Trễ** (đang là bản Beta từ 25/12/2026; thay trò đánh boss cũ): khách tới gọi món, người chơi pha đúng Công thức, đúng thứ tự; sai bị trừ điểm, nhanh được thưởng. Ba độ khó Dễ / Vừa / Khó cùng một thực đơn, đủ size. Một lượt là một ca có giờ; kỷ lục chỉ lưu trên máy. Mọi vai trò chơi được.
_Tránh_: quiz, trò chơi

**Công thức**:
Cách pha một món đồ uống theo tài liệu pha chế của chuỗi: các bước làm theo đúng thứ tự (lấy ly, topping, sốt, đá, trà, kem/nắp, ép ly, lắc) và lượng của từng bước theo Size (M/L), Độ đường (100/70/50/30/0%, pha bằng cách trộn trà có đường với trà không đường) và Mức đá (nhiều, bình thường, ít, không). Có món chỉ có size M, có món độ ngọt cố định, có món không cho nhiều đá. Dùng chung cho mọi Chi nhánh; chỉ Quản trị cấp cao sửa (ADR 0004). Dùng trong Pha Lẹ Kẻo Trễ và trong một mục riêng để xem, học Công thức.
_Tránh_: recipe, định lượng (định lượng là một phần của Công thức)

**Ca trà**:
Ca lớn có vạch ml để múc trà từ thùng; mỗi loại trà (có đường, không đường) một ca riêng. Cũng là chỗ trộn sốt với trà khi Công thức yêu cầu.
_Tránh_: cúp, bình

**Cúp đong**:
Cốc có vạch cc để đong sốt, sữa, cà phê; ba cỡ 50, 100, 500 cc. Khác Ca trà (múc trà) và ly (đồ giao khách).
_Tránh_: ca, cốc

**Vạch ly**:
Vạch chia in trên ly giao khách. Đơn đá nhiều hoặc bình thường đong trà theo Vạch ly; đơn ít đá hoặc không đá đong trà theo ml bằng Ca trà.
_Tránh_: mức nước

**Lô**:
Phần Tồn kho thực tế của một Nguyên vật liệu có cùng Ngày sản xuất (phần chưa có Ngày sản xuất tách theo ngày vào kho để Thêm Ngày sản xuất cho đúng đợt); Tồn kho thực tế là tổng các Lô. Ghi dùng trừ Lô có Ngày sản xuất sớm nhất trước. Lô quá hạn đem bỏ thì bấm **Bỏ** ở tab Hết hạn của màn Hạn dùng (**Bỏ hàng hết hạn**): trừ đúng Lô đó, không tính là đã dùng. Kiểm kho đếm dư rồi trong 36 giờ mới Nhận hàng cùng món thì phần dư đó được coi là hàng về sớm: lần Kiểm kho giảm đầu tiên sau lần nhận trừ phần dư này trước. Lô ghi nhầm Ngày sản xuất thì **Sửa Ngày sản xuất** (màn Tồn kho): chuyển cả Lô hoặc một phần sang ngày đúng, trùng ngày một Lô khác thì gộp vào; sổ kho vẫn chỉ ghi thêm và Nhật ký ghi "ngày cũ → ngày mới".
_Tránh_: batch, mẻ

**Chưa kiểm**:
Nhãn trên một Nguyên vật liệu chưa được Kiểm kho kể từ 7h sáng giờ Việt Nam gần nhất. Ghi dùng không bỏ nhãn; chỉ Kiểm kho (lưu số đếm) mới bỏ, đến 7h sáng hôm sau nhãn hiện lại. Nhãn giúp người kiểm kho đối chiếu thủ công, không thay thế Kiểm kho. Món bật **Không cần kiểm kho** (ngừng bán) không bao giờ mang nhãn này nhưng vẫn hiện ở Tồn kho và tờ giấy.
_Tránh_: chưa đếm

**Thùng chưa rõ quy cách**:
Món có thùng nhưng chưa ai biết 1 thùng bao nhiêu đơn vị lẻ (hiện là Ống hút lớn/nhỏ, đơn vị tính Bịch). Túi đựng 1/2/4 ly và Hủ đựng Topping (1 thùng = 20 cây, mỗi cây 50 cái) đã có quy cách thật. Nhập "1T" hoặc số bịch; thùng và bịch đếm riêng, hiện "1 thùng 28 bịch", không đổi qua lại. Cách làm: quy cách thùng khai quy ước 1000 (`OPEN_CASE_SIZE`) chỉ để tách số thùng khỏi số bịch, không phải số thật; số bịch từ 1000 trở lên bị chặn. Muỗng nhựa không thuộc nhóm này: nhập theo Bịch (1 bịch = 50 cái), quy cách thùng thật 40 bịch. Ảnh Xuất/Đặt hàng giữ đơn vị "Thùng" của tờ giấy (`sheet.unit`). Giới hạn: tồn là một số, nên Ghi dùng quá số bịch lẻ (1T+3 dùng 5 bịch) thành "998 bịch" mất thùng; khi đó Kiểm kho lại. Khi biết quy cách thật thì sửa quy cách thùng trong Danh mục và đổi lại số tồn cũ.
_Tránh_: quy cách 1000

**Số lượng hiện như đã nhập**:
Ở Tồn kho, Kiểm kho, Ghi dùng, số lượng không tự gộp lên thùng: nhập "6" thì hiện "6 bình", nhập "1T+3" thì hiện "1 thùng 3 cây". Khi số đã đổi (Ghi dùng, Nhận hàng...) thì hiện đơn vị lẻ. Màn đặt hàng và nhận hàng vẫn hiện theo thùng.

**Đang dùng**:
Đơn vị đã khui của một Nguyên vật liệu được **Theo dõi Đang dùng**, để biết còn dùng được đến ngày nào. Công tắc này ở từng món trong Danh mục (chỉ hiện khi món có hạn sau khui); để mặc định thì món có hạn sau khui hơn 7 ngày được theo dõi, Quản trị bật cho món hạn ngắn mà xài ít hoặc tắt cho món không cần nhắc. Mỗi lần Ghi dùng, hoặc Kiểm kho đếm ra ít hơn sổ, thêm một đơn vị (ngày khui = hôm nay). Mỗi món chỉ có một đơn vị Đang dùng: khui đơn vị mới thì đơn vị cũ tự "Hết" (Hệ thống ghi lý do thay thế); Người dùng bấm "Hết" khi dùng xong đơn vị đó. Hủy hẳn lần Ghi dùng đã khui đơn vị (nút + hoặc Hủy) thì đơn vị khui nhầm biến mất và đơn vị cũ bị thay được dùng lại đúng ngày khui cũ; sửa số lượng thì giữ nguyên.
_Tránh_: đang mở, đã khui

**Hàng đang về**:
Số lượng một Nguyên vật liệu đã được đặt với nhà cung cấp nhưng chưa nhận.
_Tránh_: hàng chờ, hàng đặt

**Tồn kho dự tính**:
Tồn kho thực tế cộng Hàng đang về; là con số báo cáo cho quản lý trước khi hàng về.
_Tránh_: tồn dự kiến, tồn ảo

**Đề xuất đặt hàng**:
Số lượng app tính cho một Nguyên vật liệu tại một lần đặt, từ lượng đã dùng, tồn còn dùng được, Hàng đang về và hạn dùng. Chỉ để Quản trị so với số quán đặt; không tự đặt hàng.
_Tránh_: đơn tự động

**Chờ nhà cung cấp**:
Danh sách hàng nhà cung cấp còn nợ quán (Hàng thiếu hoặc Trả hàng hư), không tính vào Tồn kho thực tế hay Tồn kho dự tính cho tới khi nhận.
_Tránh_: hàng nợ, backorder

**Hàng thiếu**:
Phần hàng đã đặt nhưng nhà cung cấp giao thiếu (kể cả hàng hư phát hiện lúc nhận, vd bao bị xì), chờ giao bù; lúc Nhận hàng bắt buộc ghi Lý do.
_Tránh_: hàng còn thiếu, giao thiếu

**Trả hàng hư**:
Hàng bị hư phát hiện sau khi đã vào kho, trả lại nhà cung cấp; luôn được đền bằng hàng tương đương. Bắt buộc ghi Lý do.
_Tránh_: đổi hàng, hoàn hàng, return

**Nhận hàng**:
Lần một Người dùng ghi nhận hàng của một dòng Đơn đặt hàng đã về: phần nhận tốt vào Tồn kho thực tế thành Lô theo Ngày sản xuất, phần Hàng thiếu và Trả hàng hư vào Chờ nhà cung cấp. Mỗi dòng nhận một lần và hết Hàng đang về. Nhận nhầm thì **Quản trị gỡ nhận hàng** (nút ở mục "Đã nhận gần đây" của màn Nhận hàng): xóa dòng nhận khỏi sổ kho, dòng đơn quay lại Hàng đang về, ghi Nhật ký. Chỉ gỡ lần nhận trong 3 ngày; không gỡ khi lần nhận có Hàng thiếu/hư (đã vào Chờ nhà cung cấp) hoặc món đã được Kiểm kho/Điều chỉnh sau đó (số đếm tuyệt đối làm tồn lệch).
Màn Nhận hàng chia **tab theo Ngày của đơn** ("Đơn ngày 24/11", ngày cũ nhất mở trước), trong mỗi tab chia theo Nhóm: hàng của đơn ngày nào nhận ở tab ngày đó, không gộp đơn khác ngày; chỉ đơn cùng ngày, cùng Nhóm mới gộp dòng cùng món.
**Nhận theo thứ tự ngày** (chung mọi Nhóm, máy chủ cũng chặn): chỉ nhận đơn của Ngày cũ nhất còn chờ, và chỉ khi đã đặt đơn cho ngày sau (hàng đơn ngày D về sau khi đặt đơn D+1). Chưa có đơn ngày sau thì Nhân viên không nhận được; Quản trị vẫn nhận được (có hỏi xác nhận) khi hàng thật sự đã về.
_Tránh_: nhập kho, nhập hàng

**Đối chiếu đơn nhà cung cấp**:
So ảnh đơn đã đặt (người đặt hàng chụp sau khi đặt với nhà cung cấp) với Đơn đặt hàng trong app để báo chỗ lệch (ít hơn, nhiều hơn, thiếu món, ngoài đơn) hoặc "đã ổn"; chỉ kiểm tra, không sửa Đơn đặt hàng. Đơn đã đặt vẫn là Hàng đang về.
_Tránh_: nhập đơn từ ảnh, đồng bộ đơn

**Hạn mức đọc ảnh**:
Số ảnh đơn nhà cung cấp mỗi Người dùng được gửi đọc trong một ngày (giờ Việt Nam) ở một Chi nhánh; hết thì tự so phiếu với đơn đã đặt hoặc đợi ngày mai.
_Tránh_: quota, rate limit

**Tên nhà cung cấp**:
Cách nhà cung cấp gọi một Nguyên vật liệu trên đơn của họ (kèm tên Trung, mô tả quy cách như "12 lon/thùng"); tên lạ chưa khớp thì hỏi một lần rồi nhớ cho các lần sau, nhớ riêng theo dung tích/khối lượng và chữ Trung (Ly 700cc khác Ly 960cc, 大杯 khác 小杯). Chỉ Chi nhánh gốc nhớ tên mới (các Chi nhánh khác nhận theo); ở Chi nhánh khác tên lạ phải chọn món mỗi lần.
_Tránh_: tên ngoài, alias

**Nhận bù**:
Lần nhận phần hàng nhà cung cấp còn nợ trong Chờ nhà cung cấp (nhận một phần cũng được); phần nhận vào Tồn kho thực tế thành Lô, phần còn lại tiếp tục chờ.
_Tránh_: giao bù, đền hàng

**Phiếu xuất trà**:
Tờ mỗi ngày ghi số bao trà và cafe đã lấy ra pha, chia Ca 1+2 và Ca 3, kèm Ngày sản xuất; lấy từ Ghi dùng khi cả hai ca đều có, không thì nhập tay. Ca đã lưu tay thì dùng số tay, cộng trừ thêm các Ghi dùng và Hủy Ghi dùng xảy ra sau lúc lưu; ca chưa lưu vẫn lấy từ Ghi dùng của ca đó. Kiểm kho thiếu so với sổ thì phần thiếu được điền sẵn vào Ca 3 để xem lại rồi Lưu, chỉ khi Ca 1+2 hôm đó có Ghi dùng trà. Số nhập tay không trừ Tồn kho. Món có số thì bắt buộc có Ngày sản xuất, gõ được cả ngày của Lô đã hết trong sổ.
_Tránh_: báo cáo xuất kho

**Phiếu tồn trà**:
Tờ mỗi ngày ghi số bao trà và cafe còn trong kho theo từng Ngày sản xuất, lấy từ Tồn kho sau Kiểm kho.

**Ghi dùng**:
Lần một Người dùng khai báo các Nguyên vật liệu đã lấy ra dùng và số lượng; Tồn kho thực tế bị trừ tương ứng.
_Tránh_: xuất kho, tiêu thụ, lấy hàng

**Hủy Ghi dùng**:
Lần một Người dùng gỡ một Ghi dùng đã ghi nhầm, chỉ trong ngày ghi; Tồn kho thực tế được hoàn lại và lần hủy vẫn được lưu lại. Sửa một Ghi dùng là hủy rồi ghi số mới. Trả lại sau khi món đã Kiểm kho thì Tồn kho vẫn được cộng lại đúng phần trả, đúng Ngày sản xuất (app ghi kèm một Điều chỉnh tồn kho); sửa tăng sau Kiểm kho thì số đếm giữ nguyên. Trên màn Ghi dùng, nút + trả lại từng đơn vị của lần Ghi dùng gần nhất của chính mình trong ngày (còn 1 thì hủy hẳn); màn không còn danh sách Ghi dùng trong ngày, xem lại ở Bàn giao ca.
_Tránh_: xóa Ghi dùng, hoàn tác

**Bàn giao ca**:
Dòng thời gian chung của một Chi nhánh để ca sau biết ca trước đã làm gì: các Ghi dùng (đã Hủy thì không hiện), các đơn vị Đang dùng tự Hết vì khui đơn vị mới (người làm là "Hệ thống") và các Tin nhắn bàn giao, xếp theo giờ, chia theo ngày. Mặc định xem 3 ngày gần nhất, xem thêm từng 3 ngày. Mỗi Người dùng có số việc chưa đọc: việc của người khác hoặc Hệ thống từ lần cuối mình mở xem. Mỗi Chi nhánh một Bàn giao ca riêng: Nhân viên và Quản trị quán chỉ thấy của quán mình, Quản trị cấp cao xem được mọi quán. Mở từ nút trên đầu màn Ghi dùng.
_Tránh_: nhật ký ca, chat nhóm

**Thông báo đẩy**:
Thông báo hiện trên thanh thông báo điện thoại Android (hoặc iPhone/máy tính qua web) kể cả khi đã tắt app, gửi cho mọi người đang hoạt động (không bị khóa) của Chi nhánh: **Tin nhắn bàn giao mới** (trừ người gửi, gửi cả ngoài giờ Ca; tin đến máy chủ trễ quá 10 phút thì bỏ), **Hạn dùng** mỗi ngày một lần lúc vào Ca 1 của Chi nhánh (tên các món còn 0–2 ngày; món đã quá hạn không báo, xem ở màn Hạn dùng; không có thì không báo; bấm vào mở thẳng màn Hạn dùng), **Ghi dùng** (trừ người ghi; chỉ trong giờ Ca; các lần ghi của một người được gom tới khi người đó ngừng ghi 10 giây rồi gửi một tin, vd. "Ca 1 · An dùng: 2 gói Trà xanh, 1 hộp Sữa"; lần ghi đã Hủy trong lúc chờ thì không báo). Không còn thông báo Có bản mới (thanh Có bản mới trong app vẫn hiện). Mỗi loại là một kênh riêng, tắt từng loại trong Cài đặt thông báo của Android. Web phải tự bấm **Bật thông báo** trong Menu (iPhone: chỉ khi đã Thêm vào MH chính, iOS 16.4+). Đăng xuất thì máy thôi nhận.
_Tránh_: push, noti

**Tin nhắn bàn giao**:
Lời nhắn một Người dùng gửi vào Bàn giao ca của Chi nhánh mình: chữ (tối đa 1000 ký tự) hoặc một ảnh chọn từ máy (ảnh chụp, hoặc ảnh động GIF làm "sticker"; tối đa 3 MB). Ảnh giữ 7 ngày rồi tự xóa, tin vẫn còn và ghi ảnh đã xóa. Gửi rồi không ai sửa được; chỉ Quản trị quán xóa được (dọn tin nhầm/rác, xóa cả ảnh).
_Tránh_: ghi chú ca, bình luận

**Điều chỉnh tồn kho**:
Lần một Người dùng đặt lại Tồn kho thực tế của một Nguyên vật liệu về số thực tế, có thể kèm lý do. Ngày sản xuất của các Lô được giữ: phần tăng vào phần chưa có Ngày sản xuất, phần giảm trừ Lô có Ngày sản xuất sớm nhất trước (Kiểm kho cũng vậy, trừ phần dư do hàng về sớm ở mục Lô). Nút trên màn Tồn kho đang tạm ẩn (12/2026): đổi số qua Kiểm kho.
_Tránh_: sửa kho, cân kho

**Kiểm kho**:
Lần đếm thực tế nhiều Nguyên vật liệu trên app, chỉ làm khi cần (không bắt buộc hằng ngày); mỗi số đếm là một Điều chỉnh tồn kho. Trước khi lưu, món đếm dư mà có đơn đã tới ngày về nhưng chưa nhận thì app hỏi hàng đã về chưa (đơn chưa tới ngày về, hoặc hôm nay đã nhận chuyến của đơn cũ hơn thì không hỏi); sau khi lưu, món cần Ngày sản xuất bị dư có ô nhập Ngày sản xuất cho phần dư.
_Tránh_: kiểm kê, inventory count

**Đơn đặt hàng**:
Danh sách Nguyên vật liệu và số lượng quản lý muốn đặt, lập trong app để xuất ảnh gửi cho người đặt hàng.
_Tránh_: phiếu đặt, order

**AI đề xuất đặt hàng**:
Số lượng tối thiểu nên đặt cho từng Nguyên vật liệu, đủ dùng tới hết ngày chuyến hàng sau về, app tự tính từ lần Kiểm kho gần nhất, mức dùng 14 ngày, Hàng đang về và hạn dùng. Tự học theo từng quán: khi quán đặt khác đề xuất theo cùng một hướng qua nhiều đơn thì số lần sau nghiêng theo, một hôm đông đột xuất thì không làm lệch. Áp dụng chỉ điền Đơn nháp, không bao giờ tự đặt. Mọi quán đặt 2 ngày 1 lần (từ 30/12/2026), đếm từ lần đặt gần nhất: ngày không đặt thì không đề xuất và báo kỳ tới, đặt trễ hay đặt sớm thì lịch dời theo (đơn nhóm Đóng gói không tính). Trà không đường chỉ chừa dư nửa đơn vị. Món có mức tối đa mỗi lần đặt (khóa `max_order` trong dữ liệu in của món ở Danh mục gốc, tính theo Đơn vị tính) thì đề xuất không vượt mức đó, cộng cả phần đã đặt trong ngày; người đặt vẫn tự gõ số lớn hơn được. Có thêm số đoán cho mai và ngày kia, coi như các hôm trước đặt đúng đề xuất; chỉ để xem trước, không áp dụng được. Nhóm Đóng gói chưa tính.
_Tránh_: dự báo, gợi ý

**Ngày của đơn**:
Ngày mà một Đơn đặt hàng thuộc về (giờ VN): đặt trước 18h và trước khi Kiểm kho trong ngày thì là đơn hôm nay; đặt sau khi đã Kiểm kho, hoặc từ 18h trở đi (kể cả hôm không Kiểm kho), thì là đơn ngày mai. Ảnh của ngày D gồm Đặt hàng = các đơn ngày D, Tồn kho = Hàng đang về của các đơn trước ngày D cộng Tồn kho thực tế. Ngày của đơn chỉ dùng để gom và xếp thứ tự nhận; **chữ ngày hiện cho người dùng** (tab "Đơn ngày dd/mm", câu xác nhận ở Nhận hàng, chip Đang về, Đọc ảnh đơn) là ngày bấm Đặt hàng sớm nhất của các đơn ngày đó, ảnh Xuất in ngày xuất (hôm nay); không phải ngày nhận. Cùng một hôm đặt sáng rồi đặt tối thì đơn tối ghi "dd/mm tối" (user chốt 11/12/2026).
_Tránh_: ngày đặt (giờ bấm), ngày giao

**Người đặt hàng**:
Người ngoài app nhận Đơn đặt hàng, đặt với nhà cung cấp rồi gửi ảnh đơn đã đặt vào nhóm Zalo.
_Tránh_: người mua, purchaser

**Người dùng**:
Người đăng nhập app, là thành viên của đúng một Chi nhánh và không đọc/ghi được Chi nhánh khác; mọi Người dùng cùng Chi nhánh có cùng quyền với dữ liệu kho. Người dùng bị khóa không đọc/ghi được gì. Có ba vai trò: Nhân viên, Quản trị quán, Quản trị cấp cao.
_Tránh_: tài khoản, role

**Nhân viên**:
Người dùng không có quyền quản trị: đọc/ghi dữ liệu kho của Chi nhánh mình.
_Tránh_: staff, user thường

**Quản trị quán**:
Người dùng có thêm quyền trong Chi nhánh mình: tạo/khóa/mở khóa/đặt lại mật khẩu Nhân viên, sửa Danh mục và Cài đặt, xem Nhật ký thay đổi, Gỡ nhận hàng, Chế độ phát triển. Không bổ nhiệm hay bỏ Quản trị quán, không Chuyển quán, không tạo Chi nhánh. Mỗi Chi nhánh luôn còn ít nhất một Quản trị quán. Khi nói "Quản trị" không kèm gì thì là Quản trị quán.
_Tránh_: admin, chủ, quản lý

**Quản trị cấp cao**:
Vai trò cao nhất: mọi quyền của Quản trị quán ở mọi Chi nhánh, cộng tạo Chi nhánh, bổ nhiệm/bỏ Quản trị quán, Chuyển quán, tạo Người dùng ở Chi nhánh bất kỳ, và nâng hoặc bỏ Quản trị cấp cao khác (không tự bỏ chính mình, không nâng tài khoản đang khóa). Không thuộc Chi nhánh nào về quyền: trang Hệ thống liệt kê riêng. Quản lý nhiều Chi nhánh trên web admin; trên app điện thoại vẫn làm việc ở một Chi nhánh như mọi Người dùng.
_Tránh_: super admin, owner, chủ chuỗi

**Tổng quan**:
Trang mở đầu trên web của Quản trị cấp cao, gộp mọi Chi nhánh: từng lần Hàng thiếu hoặc Trả hàng hư còn chờ (lý do, số ngày đã chờ, lịch sử nhận bù; phần nhận bù trừ vào lần cũ nhất trước) và Lô quá hạn, gần hết hạn.

**Chuyển quán**:
Quản trị cấp cao đưa một Người dùng sang Chi nhánh khác: người đó thành Nhân viên ở Chi nhánh mới, lịch sử cũ ở lại Chi nhánh cũ, phiên đang mở bị đăng xuất để đăng nhập lại. Không chuyển Quản trị quán cuối cùng của một Chi nhánh.
_Tránh_: điều chuyển, đổi chi nhánh

**Cài đặt**:
Thông tin chung của một Chi nhánh do Quản trị quán đặt, ví dụ tên Chi nhánh in lên ảnh xuất.
_Tránh_: config, settings

**Nhật ký thay đổi**:
Bản ghi ai đã thay đổi gì, lúc nào, giá trị cũ và mới.
_Tránh_: log, lịch sử, audit

**Hồ sơ cá nhân**:
Tên hiển thị và ảnh đại diện mà mỗi Người dùng tự sửa ở Menu; người cùng Chi nhánh thấy tên đó thay cho email ở Bàn giao ca và Chế độ phát triển, để trống thì hiện email.
_Tránh_: profile, avatar, tài khoản (khi nói riêng tên và ảnh)

**Chế độ phát triển**:
Chế độ dành riêng cho Quản trị, bật bằng cách bấm 10 lần vào logo ở tab Tồn kho để mở các thao tác sửa lỗi dữ liệu nâng cao (Quay lại sổ kho, Xóa dữ liệu phát sinh); chỉ tồn tại trong phiên đang mở và tự tắt khi tắt app.
_Tránh_: dev mode, debug mode, chế độ thử nghiệm

**Quay lại sổ kho**:
Thao tác trong Chế độ phát triển giúp Quản trị hủy các dòng Kiểm kho, Điều chỉnh tồn kho, Thêm/Sửa Ngày sản xuất, Ghi dùng và Bỏ hàng hết hạn từ một mốc giờ đã chọn (có thể lọc chỉ của một Người dùng), không gồm Nhận hàng và Trả hàng hư; vì sổ kho chỉ ghi thêm nên lần quay lại này có thể khôi phục được.
_Tránh_: rollback, hoàn tác kho, tua lại kho

**Xóa dữ liệu phát sinh**:
Thao tác trong Chế độ phát triển giúp Quản trị xóa toàn bộ sổ kho, Đơn đặt hàng, Nhận hàng, Hàng thiếu, Đang dùng, lượt đọc ảnh và Nhật ký thay đổi của Chi nhánh (giữ lại Danh mục, thành viên và dữ liệu in); phải gõ đúng tên Chi nhánh để xác nhận.
_Tránh_: reset, wipe, xóa trắng kho
