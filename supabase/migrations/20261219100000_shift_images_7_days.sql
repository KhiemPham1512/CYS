-- Ảnh Bàn giao ca giữ 7 ngày (trước 30, user chốt 16/12): thành viên được xóa ảnh quá 7 ngày khi app dọn lúc mở Bàn giao ca.
-- Ảnh đã gửi không xem lại được sau 7 ngày (tin vẫn còn, ghi ảnh đã xóa). Bản trước: 20261213100000_shift_images.sql.
drop policy "expired or admin delete shift images" on storage.objects;
create policy "expired or admin delete shift images" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'shift-images'
    and private.shift_image_member(name)
    and (created_at < now() - interval '7 days' or private.shift_image_admin(name))
  );
