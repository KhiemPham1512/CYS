-- Kiểm quyền tin nhắn Bàn giao ca (migration 20261208130000). Chạy cả file; rollback ở cuối.
-- Lỗi = assert sai. Dữ liệu giả.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'locked@example.test'),
  ('00000000-0000-0000-0000-00000000000d', 'admin@example.test'),
  ('00000000-0000-0000-0000-00000000000e', 'e@example.test'),
  ('00000000-0000-0000-0000-00000000000f', 'locked-admin@example.test');
insert into public.branches (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1');
insert into public.members (branch_id, user_id, is_admin, is_locked) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', false, false),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000c', false, true),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000d', true, false),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000f', true, true),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000e', true, false);

set local role authenticated;

-- Nhân viên A: gửi được tin của quán mình, người gửi là chính mình.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
insert into public.shift_messages (branch_id, body)
  values ('00000000-0000-0000-0000-0000000000a1', 'Hết sữa tươi, ca sau nhận hàng');
do $$ begin
  assert (select created_by from public.shift_messages) = '00000000-0000-0000-0000-00000000000a', 'created_by là người gửi';

  begin
    insert into public.shift_messages (branch_id, body, created_by)
      values ('00000000-0000-0000-0000-0000000000a1', 'giả người khác', '00000000-0000-0000-0000-00000000000d');
    assert false, 'không tự đặt created_by';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.shift_messages (branch_id, body) values ('00000000-0000-0000-0000-0000000000b1', 'gửi quán khác');
    assert false, 'không gửi sang quán khác';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.shift_messages (branch_id, body) values ('00000000-0000-0000-0000-0000000000a1', '   ');
    assert false, 'tin rỗng bị chặn';
  exception when check_violation then null;
  end;
  begin
    insert into public.shift_messages (branch_id, body) values ('00000000-0000-0000-0000-0000000000a1', repeat('x', 1001));
    assert false, 'tin quá 1000 ký tự bị chặn';
  exception when check_violation then null;
  end;
  begin
    insert into public.shift_messages (branch_id, body) values ('00000000-0000-0000-0000-0000000000a1', 'x' || repeat(' ', 1000));
    assert false, 'khoảng trắng thừa vẫn tính vào 1000 ký tự';
  exception when check_violation then null;
  end;

  begin
    update public.shift_messages set body = 'sửa';
    assert false, 'không sửa tin';
  exception when insufficient_privilege then null;
  end;

  -- Nhân viên không xóa được (RLS lọc, không báo lỗi): tin còn nguyên.
  delete from public.shift_messages;
  assert (select count(*) from public.shift_messages) = 1, 'nhân viên không xóa được tin';
end $$;

-- Tài khoản bị khóa: không đọc, không gửi.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c"}', true);
do $$ begin
  assert (select count(*) from public.shift_messages) = 0, 'tài khoản khóa không đọc được';
  begin
    insert into public.shift_messages (branch_id, body) values ('00000000-0000-0000-0000-0000000000a1', 'khóa rồi');
    assert false, 'tài khoản khóa không gửi được';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Quản trị quán bị khóa: không đọc, không xóa.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000f"}', true);
do $$ begin
  assert (select count(*) from public.shift_messages) = 0, 'quản trị bị khóa không đọc được';
  delete from public.shift_messages;
end $$;

-- Quản trị quán khác (B): không đọc, không xóa tin của A.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e"}', true);
do $$ begin
  assert (select count(*) from public.shift_messages) = 0, 'quán khác không đọc được';
  delete from public.shift_messages;
end $$;

-- Quản trị quán A: đọc và xóa được.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d"}', true);
do $$ begin
  assert (select count(*) from public.shift_messages) = 1, 'quản trị bị khóa và quán khác không xóa được; quản trị A đọc được';
  delete from public.shift_messages;
  assert (select count(*) from public.shift_messages) = 0, 'quản trị quán xóa được tin';
end $$;

-- Khách chưa đăng nhập: không đọc.
reset role;
set local role anon;
do $$ begin
  begin
    perform 1 from public.shift_messages;
    assert false, 'anon không đọc được';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
select 'ALL PASS';
rollback;
