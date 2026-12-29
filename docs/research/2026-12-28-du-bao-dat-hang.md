# Dự báo lượng dùng và đề xuất đặt hàng (28/12/2026)

Câu hỏi: với quán đồ uống nhỏ, mới có khoảng 5 tuần số liệu, hàng hạn ngắn, nên dùng cách nào để đề xuất lượng đặt cho từng quán, có tính cuối tuần và ngày lễ?

## Kết luận

Dùng mô hình thống kê ít tham số, học riêng từng quán: mức dùng trung bình 14 ngày × hệ số thứ × hệ số ngày lễ, rồi đặt bù tới mức cần có. Chưa dùng học máy nặng hay mô hình ngôn ngữ.

Cập nhật 29/12/2026, khi đưa vào app:

- Đề xuất cho hôm nay, tính từ lần Kiểm kho gần nhất. Mai và ngày kia chỉ để xem trước: cho tồn chạy tiếp theo mức dùng, coi như hôm trước đặt đúng đề xuất (30/12/2026).
- Giữ trung bình 14 ngày × hệ số thứ. Đã chấm 16 cách đoán mức dùng (trung bình 7 đến 28 ngày, san bằng mũ, bỏ ngoại lệ, gộp nhiều cách) trên hai quán: sai số gộp 3 ngày gần như bằng nhau, nên đổi cách đoán không đáng. Hệ số ngày lễ chưa làm.
- Thứ làm giảm hết hàng là mức dự phòng: 1,28 × độ lệch thật của món × căn số ngày phải chờ (khoảng 90% nếu sai số theo phân phối chuẩn).
- Ngày đông đột xuất: ngày dùng nhiều nhất trong 14 ngày được hạ về bằng ngày nhiều thứ hai trước khi tính; hệ số thứ cũng hạ như vậy trên 56 ngày, nếu không một thứ Hai đông sẽ thổi mọi thứ Hai sau.
- Học từ người đặt: lấy trung vị chênh lệch giữa số thật đặt và số đề xuất qua 10 lần đặt gần nhất, cần ít nhất 5 lần. Trung vị nên một, hai lần đặt lạ không kéo được. Tăng tối đa bằng một ngày dùng (ít nhất 1 đơn vị), giảm tối đa một nửa mức đó; món vừa hết hàng trong 14 ngày thì không giảm; lần đặt mà món đã quá một ngày chưa đếm thì không dùng để học.
- Chạy lại 14 ngày cũ, số lần hết hàng giảm so với công thức trước ở cả hai quán: một quán xuống thấp hơn người đặt, quán kia vẫn cao hơn một chút (số đo ở `docs/local/`).

## Đã kiểm trên số của một quán

Công thức tính: lượng dùng trong ngày = tồn đếm hôm trước + nhận − trả hư − tồn đếm hôm nay. Mỗi ngày chỉ được đoán bằng số liệu trước ngày đó. Số đo cụ thể để ở `docs/local/` (không lên repo).

- Đoán từng món từng ngày sai nhiều, nhưng gộp vài ngày (đúng mức mà quyết định đặt hàng cần) thì sai số giảm hơn một nửa.
- Trung bình 14 ngày tốt hơn hoặc ngang trung bình 7 ngày, cùng thứ và "như hôm qua" ở các Nhóm nguyên liệu.
- Hệ số thứ học theo cả Nhóm chưa ổn với vài tuần số liệu, phải kéo về 1 khi ít tuần.
- Nhóm Đóng gói quá nhiễu (nhiều ngày ra số âm vì ghi Nhận hàng và Kiểm kho lệch thứ tự): chưa đề xuất.
- Tồn về 0 thì lượng dùng đo được thấp hơn nhu cầu thật.

Giới hạn: chưa có dịp lễ lớn nào trong số liệu. Phần chạy lại dùng cùng số liệu để chọn công thức nên con số có thể đẹp hơn thực tế; phép thử sạch là các ngày sau 29/12/2026.

## Tài liệu nói gì

- Chuỗi ngắn: không có con số tối thiểu cố định, nhưng quá một, hai tham số thì thường dự báo kém ([Hyndman, FPP3 §13.7](https://otexts.com/fpp3/long-short-ts.html)).
- Chỉnh tay chỉ nên làm khi có thông tin quan trọng mà mô hình không biết, như ngày lễ; chỉnh lặt vặt thường làm kém đi ([FPP3 §6.7](https://otexts.com/fpp3/judgmental-adjustments.html)).
- Trên số bán lẻ Walmart, san bằng mũ ngang hoặc nhỉnh hơn LightGBM và chạy rẻ hơn ([arXiv 2102.13209](https://arxiv.org/pdf/2102.13209); mới xem trích đoạn, chưa đọc cả bài). Nghiên cứu khác trên cùng bộ số lại thấy LightGBM học chung nhiều chuỗi tốt hơn ([arXiv 2411.06394](https://arxiv.org/html/2411.06394v1); cũng chỉ xem trích đoạn). Vì vậy để ngỏ khi có nhiều quán và nhiều tháng.
- Mức dự phòng: cân giữa cái giá của thiếu và của thừa ([Newsvendor](https://en.wikipedia.org/wiki/Newsvendor_model)). Hàng hạn ngắn thì phải chặn thêm theo hạn dùng.
- Hàng hạn ngắn: nghiên cứu về dự báo và đặt hàng cho hàng tươi ([Broekmeulen, van Donselaar](https://ideas.repec.org/a/eee/proeco/v284y2025ics0925527325000933.html)); lấy dự phòng từ sai số thật thay vì giả định ([Trapero, Cardós, Kourentzes](https://eprints.lancs.ac.uk/id/eprint/125041)); cách dự báo đơn giản khi nhu cầu ngắt quãng ([IJF 2018](https://orca.cardiff.ac.uk/109815/1/IJF%202018%20M3%20inventory%20%28post-print%29.pdf)). Cả ba mới xem trích đoạn, chưa đọc cả bài.
- Tết 2027: mùng 1 là thứ Bảy 06/02/2027 ([VTC News](https://vtcnews.vn/tet-nguyen-dan-2027-la-ngay-nao-duong-lich-ar1053523.html)). Chưa có số liệu Tết nào để học, nên hệ số lần đầu do người đặt.

Vault: `Dự báo và phân tích What-If` (trung bình trượt, san bằng mũ, so bằng MAD trên cùng các kỳ), `Đánh giá mô hình học máy` (chấm trên số chưa thấy).
