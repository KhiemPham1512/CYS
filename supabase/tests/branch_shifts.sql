-- Kiểm giờ ca Chi nhánh (migration 20261215110000). Chạy cả file; rollback ở cuối. Lỗi = assert sai. Dữ liệu giả.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000c0', 'owner@example.test'),
  ('00000000-0000-0000-0000-0000000000c1', 'admin@example.test'),
  ('00000000-0000-0000-0000-0000000000c2', 'staff@example.test');
insert into public.branches (id) values ('00000000-0000-0000-0000-0000000000ca');
insert into public.branch_settings (branch_id, branch_name) values ('00000000-0000-0000-0000-0000000000ca', 'Quán A');
insert into public.members (branch_id, user_id, is_admin) values
  ('00000000-0000-0000-0000-0000000000ca', '00000000-0000-0000-0000-0000000000c1', true),
  ('00000000-0000-0000-0000-0000000000ca', '00000000-0000-0000-0000-0000000000c2', false);
insert into private.owners (user_id) values ('00000000-0000-0000-0000-0000000000c0');

do $$ begin
  assert (select count(*) from pg_proc where proname = 'update_branch' and pronamespace = 'public'::regnamespace) = 1,
    'bản update_branch 5 tham số cũ đã bỏ (không còn hai bản)';
  assert not has_function_privilege('anon', 'public.update_branch(uuid, text, text, text, text, time[])', 'execute'),
    'anon không gọi được update_branch';
  assert (select shifts from public.branch_settings where branch_id = '00000000-0000-0000-0000-0000000000ca')
    = '{08:00,12:00,12:00,17:00,17:00,23:00}'::time[], 'quán mới có giờ ca mặc định';
  -- Ghi thẳng giờ sai bị CHECK chặn (cả đường không qua RPC).
  begin
    update public.branch_settings set shifts = '{12:00,08:00,12:00,17:00,17:00,23:00}'
      where branch_id = '00000000-0000-0000-0000-0000000000ca';
    assert false, 'CHECK phải chặn giờ sai';
  exception when check_violation then null;
  end;
end $$;

-- Quản trị quán và Nhân viên: không sửa được giờ ca qua RPC, ghi thẳng bị RLS bỏ qua.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1"}', true);
do $$ begin
  begin
    perform public.update_branch('00000000-0000-0000-0000-0000000000ca', 'Quán A', '', '', '',
      '{07:00,12:00,12:00,17:00,17:00,23:30}');
    assert false, 'Quản trị quán không được sửa giờ ca';
  exception when insufficient_privilege then null;
  end;
  update public.branch_settings set shifts = '{07:00,12:00,12:00,17:00,17:00,23:30}';
  assert (select shifts[1] from public.branch_settings) = '08:00', 'ghi thẳng không được đổi giờ ca';
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2"}', true);
do $$ begin
  begin
    perform public.update_branch('00000000-0000-0000-0000-0000000000ca', 'Quán A', '', '', '',
      '{07:00,12:00,12:00,17:00,17:00,23:30}');
    assert false, 'Nhân viên không được sửa giờ ca';
  exception when insufficient_privilege then null;
  end;
  update public.branch_settings set shifts = '{07:00,12:00,12:00,17:00,17:00,23:30}';
  assert (select shifts[1] from public.branch_settings) = '08:00', 'Nhân viên ghi thẳng không đổi được giờ ca';
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c0"}', true);
do $$
declare bad time[];
begin
  -- Giờ sai: kết thúc trước bắt đầu, chồng ca, thiếu ca, có null, mảng 2 chiều.
  for bad in select unnest(array[
    '{12:00,08:00,12:00,17:00,17:00,23:00}', '{08:00,12:00,11:00,17:00,17:00,23:00}',
    '{08:00,12:00,12:00,17:00}', '{08:00,12:00,12:00,null,17:00,23:00}',
    '{08:00,08:00,12:00,17:00,17:00,23:00}'
  ]::text[])::time[] loop
    begin
      perform public.update_branch('00000000-0000-0000-0000-0000000000ca', 'Quán A', '', '', '', bad);
      assert false, 'giờ sai phải lỗi: ' || bad::text;
    exception when sqlstate '22023' then null;
    end;
  end loop;
  begin
    perform public.update_branch('00000000-0000-0000-0000-0000000000ca', 'Quán A', '', '', '',
      '{{08:00,12:00,12:00},{17:00,17:00,23:00}}');
    assert false, 'mảng 2 chiều phải lỗi';
  exception when sqlstate '22023' then null;
  end;

  -- Đúng: 23:30 và 24:00 được; null giữ nguyên giờ cũ; app cũ gọi 5 tham số vẫn chạy.
  perform public.update_branch('00000000-0000-0000-0000-0000000000ca', 'Quán A', '', '', '',
    '{07:00,12:00,12:00,17:00,17:00,23:30}');
  assert (select shifts from public.branch_settings where branch_id = '00000000-0000-0000-0000-0000000000ca')
    = '{07:00,12:00,12:00,17:00,17:00,23:30}'::time[], 'lưu giờ ca';
  perform public.update_branch('00000000-0000-0000-0000-0000000000ca', 'Quán B', '', '', '');
  assert (select branch_name = 'Quán B' and shifts[6] = '23:30'
          from public.branch_settings where branch_id = '00000000-0000-0000-0000-0000000000ca'), 'gọi 5 tham số giữ giờ ca';
  perform public.update_branch('00000000-0000-0000-0000-0000000000ca', 'Quán B', '', '', '',
    '{08:00,12:00,12:00,17:00,17:00,24:00}');
  assert (select shifts[6] = '24:00' from public.branch_settings
          where branch_id = '00000000-0000-0000-0000-0000000000ca'), '24:00 được';
end $$;

select 'ALL PASS' as result;
rollback;
