# Công thức pha chế để trên Supabase, không để trong code

Repo công khai trên GitHub và gói JS của bản web ai cũng tải được mà không cần đăng nhập, nên dữ liệu nào nằm trong code là công khai. Công thức (tên món có thương hiệu, định lượng từng bước) là tài liệu nội bộ của chuỗi. Quyết định: Công thức nằm ở bảng Supabase, dùng chung mọi Chi nhánh (không gắn `branch_id`); RLS cho Người dùng đang hoạt động ở bất kỳ Chi nhánh nào đọc, chỉ Quản trị cấp cao ghi. Dữ liệu được chép từ tài liệu pha chế thành file SQL chỉ để trên máy (gitignore), chạy qua Supabase MCP; test và dữ liệu mẫu trong repo dùng món hư cấu.

## Considered Options

- **Viết công thức thật vào code**: lộ công khai qua repo và gói web. Bỏ.
- **File gitignore gói vào lúc dựng app**: gói web vẫn tải công khai được, và bản web tự dựng từ `main` không có file đó. Bỏ.
- **Công thức hư cấu trong code**: không lộ gì nhưng mất mục đích luyện công thức thật. Bỏ.

## Consequences

- Game pha chế và mục xem Công thức cần mạng lúc mở để tải Công thức (đúng với quyết định 16/12/2026 không làm chế độ mất mạng).
- Sửa Công thức không cần phát hành app mới; ngược lại, lược đồ bảng phải diễn đạt đủ: bước theo thứ tự, lượng theo Size / Độ đường / Mức đá, ràng buộc từng món.
- Bảng mới cần test SQL ca xấu (chưa đăng nhập, tài khoản bị khóa, Quản trị quán/Nhân viên ghi → bị chặn).
- Người dùng đang hoạt động vẫn đọc được toàn bộ Công thức qua API: chấp nhận, vì nhân viên vốn được phát tài liệu này.
