-- Kiểm thông báo theo ca (migration 20261216100000). Chạy cả file; rollback ở cuối. Lỗi = assert sai. Dữ liệu giả.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000d1', 'a@example.test'),
  ('00000000-0000-0000-0000-0000000000d2', 'b@example.test'),
  ('00000000-0000-0000-0000-0000000000d3', 'c@example.test');
insert into public.branches (id) values
  ('00000000-0000-0000-0000-0000000000da'), -- trong giờ ca
  ('00000000-0000-0000-0000-0000000000db'); -- ngoài giờ ca
insert into public.branch_settings (branch_id, branch_name) values
  ('00000000-0000-0000-0000-0000000000da', 'Quán A'),
  ('00000000-0000-0000-0000-0000000000db', 'Quán B');
-- Quán A: Ca 1 phủ giờ hiện tại. Quán B: cả ba ca nằm ở nửa ngày còn lại (ngoài giờ ca).
-- shortcut: chạy test trong 23h58–24h VN thì Quán A buổi chiều không còn trong Ca 1; chạy lại sau nửa đêm.
update public.branch_settings set shifts = case
  when (now() at time zone 'Asia/Ho_Chi_Minh')::time < '12:00' then
    case branch_id when '00000000-0000-0000-0000-0000000000da' then '{00:00,12:00,12:00,13:00,13:00,24:00}'::time[]
      else '{12:00,16:00,16:00,20:00,20:00,24:00}'::time[] end
  else
    case branch_id when '00000000-0000-0000-0000-0000000000da' then '{12:00,23:58,23:58,23:59,23:59,24:00}'::time[]
      else '{00:00,04:00,04:00,08:00,08:00,12:00}'::time[] end
  end
  where branch_id in ('00000000-0000-0000-0000-0000000000da', '00000000-0000-0000-0000-0000000000db');
insert into public.members (branch_id, user_id) values
  ('00000000-0000-0000-0000-0000000000da', '00000000-0000-0000-0000-0000000000d1'),
  ('00000000-0000-0000-0000-0000000000da', '00000000-0000-0000-0000-0000000000d2'),
  ('00000000-0000-0000-0000-0000000000db', '00000000-0000-0000-0000-0000000000d3');
insert into public.item_groups (id, branch_id, name) values
  ('00000000-0000-0000-0000-0000000000dc', '00000000-0000-0000-0000-0000000000da', 'Nhóm A'),
  ('00000000-0000-0000-0000-0000000000dd', '00000000-0000-0000-0000-0000000000db', 'Nhóm B');
insert into public.items (id, branch_id, group_id, name, unit) values
  ('00000000-0000-0000-0000-0000000000de', '00000000-0000-0000-0000-0000000000da', '00000000-0000-0000-0000-0000000000dc', 'Món A', 'Hộp'),
  ('00000000-0000-0000-0000-0000000000df', '00000000-0000-0000-0000-0000000000db', '00000000-0000-0000-0000-0000000000dd', 'Món B', 'Hộp');

-- Ca theo giờ VN: biên đầu ca thuộc ca đó, biên cuối thuộc ca sau; 24:00 là hết ngày; ngoài giờ = null.
do $$
declare
  s time[] := '{07:00,12:00,12:00,17:00,17:00,23:30}';
  vn text := ' Asia/Ho_Chi_Minh';
begin
  assert private.shift_of(s, ('2026-12-16 06:59' || vn)::timestamptz) is null, '6h59 ngoài giờ';
  assert private.shift_of(s, ('2026-12-16 07:00' || vn)::timestamptz) = 1, '7h là Ca 1';
  assert private.shift_of(s, ('2026-12-16 12:00' || vn)::timestamptz) = 2, '12h là Ca 2';
  assert private.shift_of(s, ('2026-12-16 23:15' || vn)::timestamptz) = 3, '23h15 còn Ca 3';
  assert private.shift_of(s, ('2026-12-16 23:30' || vn)::timestamptz) is null, '23h30 hết ca';
  assert private.shift_of('{08:00,12:00,12:00,17:00,17:00,24:00}', ('2026-12-16 23:59' || vn)::timestamptz) = 3,
    'ca tới 24:00 gồm 23h59';
  assert private.shift_of(s, '2026-12-16 00:30+00'::timestamptz) = 1, '00:30 UTC = 7h30 VN là Ca 1';
end $$;

-- Ghi dùng trong giờ ca: vào hàng đợi; ghi Kiểm kho thì không; quán ngoài giờ ca thì không.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1"}', true);
insert into public.stock_movements (branch_id, item_id, kind, qty) values
  ('00000000-0000-0000-0000-0000000000da', '00000000-0000-0000-0000-0000000000de', 'use', 1),
  ('00000000-0000-0000-0000-0000000000da', '00000000-0000-0000-0000-0000000000de', 'use', 2);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d3"}', true);
insert into public.stock_movements (branch_id, item_id, kind, qty) values
  ('00000000-0000-0000-0000-0000000000db', '00000000-0000-0000-0000-0000000000df', 'use', 1);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d2"}', true);
insert into public.stock_movements (branch_id, item_id, kind, qty, expected_qty) values
  ('00000000-0000-0000-0000-0000000000da', '00000000-0000-0000-0000-0000000000de', 'count', 3, 3);

-- App (Nhân viên đã đăng nhập, anon) không đọc hàng đợi, không nhận lô thay send-push.
do $$ begin
  begin
    perform 1 from private.use_push_queue;
    assert false, 'app không đọc được hàng đợi';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.claim_use_push('00000000-0000-0000-0000-0000000000da', '00000000-0000-0000-0000-0000000000d1');
    assert false, 'app không nhận lô của người khác';
  exception when insufficient_privilege then null;
  end;
  begin
    perform private.push_expiry_due();
    assert false, 'app không tự kích tin Hạn dùng';
  exception when insufficient_privilege then null;
  end;
end $$;
set local role anon;
do $$ begin
  begin
    perform public.claim_use_push('00000000-0000-0000-0000-0000000000da', '00000000-0000-0000-0000-0000000000d1');
    assert false, 'anon không nhận được lô';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from private.use_push_queue;
    assert false, 'anon không đọc được hàng đợi';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
do $$ begin
  assert not has_function_privilege('anon', 'public.claim_use_push(uuid, uuid)', 'execute'), 'anon không nhận lô';
  assert has_function_privilege('service_role', 'public.claim_use_push(uuid, uuid)', 'execute'), 'send-push nhận được lô';
  assert (select count(*) from private.use_push_queue where branch_id = '00000000-0000-0000-0000-0000000000da') = 1,
    'hai dòng Ghi dùng một lệnh = một lô; Kiểm kho không vào hàng đợi';
  assert (select user_id from private.use_push_queue where branch_id = '00000000-0000-0000-0000-0000000000da')
    = '00000000-0000-0000-0000-0000000000d1', 'lô của đúng người ghi';
  assert not exists (select 1 from private.use_push_queue where branch_id = '00000000-0000-0000-0000-0000000000db'),
    'ngoài giờ ca không báo';
end $$;

-- Chưa yên 10 giây thì chưa nhận; yên rồi thì nhận đúng một lần, kèm ca của lần ghi cuối.
do $$
declare
  v_since timestamptz;
  v_shift int;
begin
  assert not exists (select 1 from public.claim_use_push('00000000-0000-0000-0000-0000000000da', '00000000-0000-0000-0000-0000000000d1')),
    'vừa ghi thì chưa gửi';
  update private.use_push_queue set first_at = now() - interval '15 seconds', last_at = now() - interval '11 seconds';
  select since, shift into v_since, v_shift
    from public.claim_use_push('00000000-0000-0000-0000-0000000000da', '00000000-0000-0000-0000-0000000000d1');
  assert v_since = now() - interval '15 seconds', 'trả mốc đầu lô';
  assert v_shift = private.shift_of((select shifts from public.branch_settings where branch_id = '00000000-0000-0000-0000-0000000000da'), now() - interval '11 seconds'),
    'trả ca của lần ghi cuối';
  assert not exists (select 1 from public.claim_use_push('00000000-0000-0000-0000-0000000000da', '00000000-0000-0000-0000-0000000000d1')),
    'lô đã nhận thì không gửi lần hai';
  -- Lô sót quá 2 phút (lời gọi trước lỗi): lần ghi mới bắt đầu lô mới.
  insert into private.use_push_queue values ('00000000-0000-0000-0000-0000000000da', '00000000-0000-0000-0000-0000000000d2',
    now() - interval '1 hour', now() - interval '1 hour');
end $$;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d2"}', true);
insert into public.stock_movements (branch_id, item_id, kind, qty) values
  ('00000000-0000-0000-0000-0000000000da', '00000000-0000-0000-0000-0000000000de', 'use', 1);
reset role;
do $$ begin
  assert (select first_at from private.use_push_queue where user_id = '00000000-0000-0000-0000-0000000000d2') = now(),
    'lô sót cũ bị thay bằng lô mới';
end $$;

-- Hạn dùng: quán đang trong Ca 1 được đánh dấu hôm nay đúng một lần; quán ngoài Ca 1 không.
do $$
declare
  v_mark date;
  v_calls bigint;
begin
  -- Quán thật đang trong Ca 1 cũng được đánh dấu ở lần gọi đầu (rollback cuối file); lần hai thì không còn quán nào.
  perform private.push_expiry_due();
  v_mark := (select last_on from private.expiry_push_days where branch_id = '00000000-0000-0000-0000-0000000000da');
  assert v_mark = (now() at time zone 'Asia/Ho_Chi_Minh')::date, 'quán trong Ca 1 được báo hôm nay';
  assert not exists (select 1 from private.expiry_push_days where branch_id = '00000000-0000-0000-0000-0000000000db'),
    'quán ngoài Ca 1 chưa báo';
  v_calls := (select count(*) from net.http_request_queue);
  perform private.push_expiry_due(); -- lần hai cùng ngày: không gửi thêm
  assert (select count(*) from net.http_request_queue) = v_calls, 'mỗi quán một tin Hạn dùng một ngày';
  assert exists (select 1 from cron.job where jobname = 'push-expiry-shift' and schedule = '*/5 * * * *'), 'cron mới';
  assert not exists (select 1 from cron.job where jobname = 'push-expiry'), 'bỏ tin 7h sáng chung';
end $$;

rollback;
