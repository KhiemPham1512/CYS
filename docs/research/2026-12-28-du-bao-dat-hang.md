# Dự báo lượng dùng và đề xuất đặt hàng (28/12/2026)

Câu hỏi: với quán đồ uống nhỏ, mới có khoảng 5 tuần số liệu, hàng hạn ngắn, nên dùng cách nào để đề xuất lượng đặt cho từng quán, có tính cuối tuần và ngày lễ?

## Kết luận

Dùng mô hình thống kê ít tham số, học riêng từng quán: mức dùng trung bình 14 ngày × hệ số thứ × hệ số ngày lễ, rồi đặt bù tới mức cần có. Chưa dùng học máy nặng hay mô hình ngôn ngữ.

## Đã kiểm trên số của một quán

Công thức tính: lượng dùng trong ngày = tồn đếm hôm trước + nhận − trả hư − tồn đếm hôm nay. Mỗi ngày chỉ được đoán bằng số liệu trước ngày đó. Số đo cụ thể để ở `docs/local/` (không lên repo).

- Đoán từng món từng ngày sai nhiều, nhưng gộp vài ngày (đúng mức mà quyết định đặt hàng cần) thì sai số giảm hơn một nửa.
- Trung bình 14 ngày tốt hơn hoặc ngang trung bình 7 ngày, cùng thứ và "như hôm qua" ở các Nhóm nguyên liệu.
- Hệ số thứ học theo cả Nhóm chưa ổn với vài tuần số liệu, phải kéo về 1 khi ít tuần.
- Nhóm Đóng gói quá nhiễu (nhiều ngày ra số âm vì ghi Nhận hàng và Kiểm kho lệch thứ tự): chưa đề xuất.
- Tồn về 0 thì lượng dùng đo được thấp hơn nhu cầu thật.

Giới hạn: một quán, chưa có dịp lễ lớn nào trong số liệu, chưa mô phỏng số lần hết hàng khi đặt theo đề xuất.

## Tài liệu nói gì

- Chuỗi ngắn: không có con số tối thiểu cố định, nhưng quá một, hai tham số thì thường dự báo kém ([Hyndman, FPP3 §13.7](https://otexts.com/fpp3/long-short-ts.html)).
- Chỉnh tay chỉ nên làm khi có thông tin quan trọng mà mô hình không biết, như ngày lễ; chỉnh lặt vặt thường làm kém đi ([FPP3 §6.7](https://otexts.com/fpp3/judgmental-adjustments.html)).
- Trên số bán lẻ Walmart, san bằng mũ ngang hoặc nhỉnh hơn LightGBM và chạy rẻ hơn ([arXiv 2102.13209](https://arxiv.org/pdf/2102.13209); mới xem trích đoạn, chưa đọc cả bài). Nghiên cứu khác trên cùng bộ số lại thấy LightGBM học chung nhiều chuỗi tốt hơn ([arXiv 2411.06394](https://arxiv.org/html/2411.06394v1); cũng chỉ xem trích đoạn). Vì vậy để ngỏ khi có nhiều quán và nhiều tháng.
- Mức dự phòng: cân giữa cái giá của thiếu và của thừa ([Newsvendor](https://en.wikipedia.org/wiki/Newsvendor_model)). Hàng hạn ngắn thì phải chặn thêm theo hạn dùng.
- Tết 2027: mùng 1 là thứ Bảy 06/02/2027 ([VTC News](https://vtcnews.vn/tet-nguyen-dan-2027-la-ngay-nao-duong-lich-ar1053523.html)). Chưa có số liệu Tết nào để học, nên hệ số lần đầu do người đặt.

Vault: `Dự báo và phân tích What-If` (trung bình trượt, san bằng mũ, so bằng MAD trên cùng các kỳ), `Đánh giá mô hình học máy` (chấm trên số chưa thấy).
