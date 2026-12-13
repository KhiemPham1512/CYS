-- Kiểm quyền thông báo đẩy (migration 20261214100000). Chạy cả file; rollback ở cuối. Lỗi = assert sai. Dữ liệu giả.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
select public.register_push_device('token-a-0000000000000000');
select public.register_push_device('token-a-0000000000000000'); -- đăng ký lại không lỗi

do $$ begin
  begin
    perform 1 from public.push_devices;
    assert false, 'app không đọc được bảng token';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.push_devices (token) values ('token-chen-thang-000000000');
    assert false, 'app không ghi thẳng bảng token';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.register_push_device('ngan');
    assert false, 'token quá ngắn bị chặn';
  exception when check_violation then null;
  end;
  begin
    perform public.push_secret_ok('x');
    assert false, 'app không dò được khóa bí mật';
  exception when insufficient_privilege then null;
  end;
  begin
    perform private.push_call('{"kind":"expiry"}'::jsonb);
    assert false, 'app không tự gọi send-push qua DB';
  exception when insufficient_privilege then null;
  end;
end $$;

-- B không xóa được token của A; máy chung: B đăng nhập trên máy A thì token chuyển sang B.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', true);
select public.unregister_push_device('token-a-0000000000000000');
reset role;
do $$ begin
  assert (select user_id from public.push_devices where token = 'token-a-0000000000000000')
    = '00000000-0000-0000-0000-00000000000a', 'người khác không xóa được token';
end $$;
set local role authenticated;
select public.register_push_device('token-a-0000000000000000');
reset role;
do $$ begin
  assert (select user_id from public.push_devices where token = 'token-a-0000000000000000')
    = '00000000-0000-0000-0000-00000000000b', 'đăng nhập người khác trên cùng máy thì token chuyển chủ';
end $$;

-- Mỗi người giữ 5 máy mới nhất.
set local role authenticated;
select public.register_push_device('token-b-' || g || '-00000000000000') from generate_series(1, 7) g;
reset role;
do $$ begin
  assert (select count(*) from public.push_devices where user_id = '00000000-0000-0000-0000-00000000000b') = 5,
    'giữ tối đa 5 máy';
end $$;

-- Chưa đăng nhập: không đăng ký được.
set local role anon;
do $$ begin
  begin
    perform public.register_push_device('token-anon-00000000000000');
    assert false, 'anon không đăng ký được';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Gửi tin Bàn giao ca: trigger xếp một lời gọi send-push (pg_net) mà không làm hỏng việc ghi tin.
insert into public.branches (id) values ('00000000-0000-0000-0000-0000000000a1');
insert into public.members (branch_id, user_id, is_admin, is_locked) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', false, false);
create temp table queued_before as select count(*) as n from net.http_request_queue;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
insert into public.shift_messages (branch_id, body) values ('00000000-0000-0000-0000-0000000000a1', 'Ca sau nhận hàng');
reset role;
do $$ begin
  assert (select count(*) from public.shift_messages where body = 'Ca sau nhận hàng') = 1, 'tin vẫn ghi được';
  assert (select count(*) from net.http_request_queue) = (select n from queued_before) + 1, 'trigger xếp đúng một lời gọi send-push';
end $$;

-- service_role kiểm khóa: sai thì false.
set local role service_role;
do $$ begin
  assert public.push_secret_ok('sai') = false, 'khóa sai bị từ chối';
end $$;
reset role;

rollback;
