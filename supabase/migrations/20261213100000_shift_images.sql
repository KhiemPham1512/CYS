-- Bàn giao ca gửi ảnh (ảnh chụp hoặc "sticker" GIF từ máy). Ảnh ở bucket riêng tư shift-images, đường dẫn
-- `<branch_id>/<uuid>.jpg|gif`; tin nhắn trỏ tới ảnh qua cột image_path. Ảnh giữ 30 ngày: Storage chặn xóa
-- storage.objects bằng SQL (trigger protect_delete), nên app của thành viên tự xóa ảnh quá 30 ngày khi mở Bàn giao ca.
-- Đe dọa (G1): quán khác xem ảnh → bucket riêng tư + policy theo thư mục quán; tải file lạ/quá lớn → chỉ JPEG/GIF ≤ 3 MB;
-- Nhân viên xóa/ghi đè ảnh người khác → không có policy update, xóa chỉ ảnh quá 30 ngày (ai cũng được) hoặc Quản trị quán;
-- tài khoản khóa → is_active_member; tin trỏ ảnh quán khác → check tiền tố image_path = branch_id.
-- shortcut: không giới hạn số ảnh mỗi người mỗi ngày (chỉ ≤ 3 MB/ảnh, file mồ côi bị dọn sau 30 ngày); thấy dung lượng
-- Storage tăng bất thường thì thêm trần theo ngày (như read_usage). contentType do app khai, bucket không đọc byte.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shift-images', 'shift-images', false, 3 * 1024 * 1024, array['image/jpeg', 'image/gif'])
on conflict (id) do nothing;

-- Thành viên đang hoạt động của quán ở thư mục đầu. CASE để không ép kiểu uuid khi tên thư mục lạ (lỗi thay vì false).
create function private.shift_image_member(p_name text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select case
    when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|gif)$'
    then private.is_active_member(split_part(p_name, '/', 1)::uuid)
    else false
  end
$$;
create function private.shift_image_admin(p_name text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select case
    when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
    then private.is_branch_admin(split_part(p_name, '/', 1)::uuid)
    else false
  end
$$;
revoke all on function private.shift_image_member(text) from public;
revoke all on function private.shift_image_admin(text) from public;
grant execute on function private.shift_image_member(text) to authenticated;
grant execute on function private.shift_image_admin(text) to authenticated;

create policy "members read shift images" on storage.objects
  for select to authenticated
  using (bucket_id = 'shift-images' and private.shift_image_member(name));
create policy "members upload shift images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'shift-images' and private.shift_image_member(name));
create policy "expired or admin delete shift images" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'shift-images'
    and private.shift_image_member(name)
    and (created_at < now() - interval '30 days' or private.shift_image_admin(name))
  );

alter table public.shift_messages
  add column image_path text,
  drop constraint shift_messages_body_check,
  add constraint shift_messages_body_check
    check (char_length(body) <= 1000 and (btrim(body) <> '' or image_path is not null)),
  add constraint shift_messages_image_path_check
    check (image_path is null or image_path ~ ('^' || branch_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|gif)$'));
alter table public.shift_messages alter column body set default '';
grant insert (image_path) on public.shift_messages to authenticated;
