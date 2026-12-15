-- Kiểm quyền ảnh Bàn giao ca (migration 20261213100000). Chạy cả file; rollback ở cuối.
-- Lỗi = assert sai. Dữ liệu giả. Xóa qua SQL cần bật storage.allow_delete_query (Storage API cũng xóa theo RLS này).
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'locked@example.test'),
  ('00000000-0000-0000-0000-00000000000d', 'admin@example.test'),
  ('00000000-0000-0000-0000-00000000000e', 'e@example.test');
insert into public.branches (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1');
insert into public.members (branch_id, user_id, is_admin, is_locked) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', false, false),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000c', false, true),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000d', true, false),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000e', true, false);
-- Ảnh cũ 8 ngày và ảnh 6 ngày của quán A (tạo sẵn bằng quyền hệ thống).
insert into storage.objects (bucket_id, name, created_at) values
  ('shift-images', '00000000-0000-0000-0000-0000000000a1/00000000-0000-0000-0000-000000000011.jpg', now() - interval '8 days'),
  ('shift-images', '00000000-0000-0000-0000-0000000000a1/00000000-0000-0000-0000-000000000012.jpg', now() - interval '6 days');
set local storage.allow_delete_query = 'true';

set local role authenticated;

-- Nhân viên A: tải lên thư mục quán mình (JPEG/GIF), gửi tin chỉ có ảnh.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
insert into storage.objects (bucket_id, name) values
  ('shift-images', '00000000-0000-0000-0000-0000000000a1/00000000-0000-0000-0000-000000000013.gif');
insert into public.shift_messages (branch_id, image_path) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1/00000000-0000-0000-0000-000000000013.gif');
do $$ begin
  assert (select count(*) from storage.objects where bucket_id = 'shift-images') = 3, 'thành viên đọc được ảnh quán mình';
  assert (select body from public.shift_messages) = '', 'tin chỉ có ảnh, chữ rỗng';

  begin
    insert into storage.objects (bucket_id, name) values
      ('shift-images', '00000000-0000-0000-0000-0000000000b1/00000000-0000-0000-0000-000000000021.jpg');
    assert false, 'không tải ảnh vào thư mục quán khác';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into storage.objects (bucket_id, name) values
      ('shift-images', '00000000-0000-0000-0000-0000000000a1/x.svg');
    assert false, 'tên file lạ bị chặn';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into storage.objects (bucket_id, name) values ('shift-images', 'abc/../x.jpg');
    assert false, 'thư mục không phải uuid bị chặn (không lỗi ép kiểu)';
  exception when insufficient_privilege then null;
  end;
  begin
    update storage.objects set metadata = '{}' where bucket_id = 'shift-images';
    assert not found, 'không ghi đè ảnh (không có policy update)';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.shift_messages (branch_id, image_path) values
      ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1/00000000-0000-0000-0000-000000000021.jpg');
    assert false, 'tin không trỏ ảnh quán khác';
  exception when check_violation then null;
  end;
  begin
    insert into public.shift_messages (branch_id, image_path) values
      ('00000000-0000-0000-0000-0000000000a1', 'https://example.test/a.jpg');
    assert false, 'image_path phải là đường dẫn trong bucket';
  exception when check_violation then null;
  end;
  begin
    insert into public.shift_messages (branch_id) values ('00000000-0000-0000-0000-0000000000a1');
    assert false, 'tin không chữ không ảnh bị chặn';
  exception when check_violation then null;
  end;

  -- Nhân viên xóa được ảnh quá 7 ngày (dọn tự động), không xóa được ảnh 6 ngày.
  delete from storage.objects where bucket_id = 'shift-images';
  assert (select count(*) from storage.objects where bucket_id = 'shift-images') = 2, 'nhân viên chỉ xóa ảnh quá 7 ngày';
end $$;

-- Tài khoản bị khóa: không xem, không tải lên.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
do $$ begin
  assert (select count(*) from storage.objects where bucket_id = 'shift-images') = 0, 'tài khoản khóa không xem được ảnh';
  begin
    insert into storage.objects (bucket_id, name) values
      ('shift-images', '00000000-0000-0000-0000-0000000000a1/00000000-0000-0000-0000-000000000014.jpg');
    assert false, 'tài khoản khóa không tải lên được';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Quản trị quán khác (B): không xem, không xóa ảnh quán A.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}', true);
do $$ begin
  assert (select count(*) from storage.objects where bucket_id = 'shift-images') = 0, 'quán khác không xem được ảnh';
  delete from storage.objects where bucket_id = 'shift-images';
end $$;

-- Quản trị quán A: xóa được ảnh mới (khi xóa tin).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
do $$ begin
  assert (select count(*) from storage.objects where bucket_id = 'shift-images') = 2, 'quán khác không xóa được; quản trị A thấy 2 ảnh';
  delete from storage.objects where bucket_id = 'shift-images';
  assert (select count(*) from storage.objects where bucket_id = 'shift-images') = 0, 'quản trị quán xóa được ảnh';
end $$;

reset role;
set local role anon;
do $$ begin
  assert (select count(*) from storage.objects where bucket_id = 'shift-images') = 0, 'anon không xem được ảnh';
exception when insufficient_privilege then null;
end $$;

reset role;
select 'ALL PASS';
rollback;
