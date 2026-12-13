-- Kiểm Web Push (migration 20261215100000). Chạy cả file; rollback ở cuối. Lỗi = assert sai. Dữ liệu giả.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
select public.register_web_push('https://web.push.apple.com/QGt-thu-a', repeat('A', 87), repeat('a', 22));
select public.register_web_push('https://fcm.googleapis.com/fcm/send/thu-a', repeat('C', 87), repeat('c', 22));

do $$ begin
  begin
    perform public.register_web_push('https://evil.example/x', repeat('A', 87), repeat('a', 22));
    assert false, 'endpoint ngoài dịch vụ push bị chặn';
  exception when check_violation then null;
  end;
  begin
    perform public.register_web_push('http://web.push.apple.com/x', repeat('A', 87), repeat('a', 22));
    assert false, 'endpoint không https bị chặn';
  exception when check_violation then null;
  end;
  begin
    perform public.register_web_push('https://web.push.apple.com.evil.example/x', repeat('A', 87), repeat('a', 22));
    assert false, 'tên miền giả dạng Apple bị chặn';
  exception when check_violation then null;
  end;
  begin
    perform public.register_web_push('https://web.push.apple.com/x', 'khoa sai', repeat('a', 22));
    assert false, 'khóa p256dh sai dạng bị chặn';
  exception when check_violation then null;
  end;
  begin
    perform public.register_web_push('https://web.push.apple.com/x', repeat('A', 87), null);
    assert false, 'thiếu khóa auth bị chặn';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform 1 from public.push_devices;
    assert false, 'app không đọc được bảng đăng ký';
  exception when insufficient_privilege then null;
  end;
end $$;

-- B không xóa được đăng ký của A; B đăng nhập trên cùng trình duyệt thì đăng ký chuyển sang B, khóa mới thay khóa cũ.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', true);
select public.unregister_push_device('https://web.push.apple.com/QGt-thu-a');
reset role;
do $$ begin
  assert (select user_id from public.push_devices where token = 'https://web.push.apple.com/QGt-thu-a')
    = '00000000-0000-0000-0000-00000000000a', 'người khác không xóa được đăng ký';
end $$;
set local role authenticated;
select public.register_web_push('https://web.push.apple.com/QGt-thu-a', repeat('B', 87), repeat('b', 22));
reset role;
do $$ begin
  assert (select user_id = '00000000-0000-0000-0000-00000000000b' and p256dh = repeat('B', 87) and auth = repeat('b', 22)
    from public.push_devices where token = 'https://web.push.apple.com/QGt-thu-a'), 'đăng ký chuyển chủ và nhận khóa mới';
end $$;

-- Đăng xuất: chủ xóa được đăng ký của mình.
set local role authenticated;
select public.unregister_push_device('https://web.push.apple.com/QGt-thu-a');
reset role;
do $$ begin
  assert not exists (select 1 from public.push_devices where token = 'https://web.push.apple.com/QGt-thu-a'),
    'đăng xuất xóa đăng ký';
end $$;

-- Chưa đăng nhập: không đăng ký được.
set local role anon;
do $$ begin
  begin
    perform public.register_web_push('https://web.push.apple.com/anon', repeat('A', 87), repeat('a', 22));
    assert false, 'anon không đăng ký được';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

rollback;
