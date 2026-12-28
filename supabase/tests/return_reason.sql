-- Kiểm lý do Trả hàng hư (migration 20261230100000). Chạy cả file; rollback ở cuối. Lỗi = assert sai.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'c@example.test'),
  ('00000000-0000-0000-0000-00000000000e', 'e@example.test');
insert into public.branches (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1');
insert into public.members (branch_id, user_id, is_locked) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', false),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000c', true),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000e', false);
insert into public.item_groups (id, branch_id, name) values
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1', 'Nhóm A');
insert into public.items (id, branch_id, group_id, name, unit) values
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'Món A', 'Hộp');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);

do $$ begin
  perform public.return_damaged('00000000-0000-0000-0000-0000000000a3', 1, '2026-11-10', null, '  Rách bao  ');
  perform public.return_damaged('00000000-0000-0000-0000-0000000000a3', 2, '2026-11-10', null);
  assert (select note from public.supplier_owed where qty = 1) = 'Rách bao', 'lưu lý do đã cắt khoảng trắng';
  assert (select note from public.supplier_owed where qty = 2) is null, 'app cũ gọi 4 tham số vẫn chạy';
  begin
    perform public.return_damaged('00000000-0000-0000-0000-0000000000a3', 1, '2026-11-10', null, repeat('x', 201));
    assert false, 'lý do quá 200 ký tự phải bị chặn';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.return_damaged('00000000-0000-0000-0000-0000000000a3', 1, null, null, 'x');
    assert false, 'thiếu Lô phải bị chặn';
  exception when sqlstate '22023' then null;
  end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c"}', true);
do $$ begin
  begin
    perform public.return_damaged('00000000-0000-0000-0000-0000000000a3', 1, '2026-11-10', null, 'x');
    assert false, 'tài khoản bị khóa không trả được';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e"}', true);
do $$ begin
  begin
    perform public.return_damaged('00000000-0000-0000-0000-0000000000a3', 1, '2026-11-10', null, 'x');
    assert false, 'người quán khác không trả được';
  exception when insufficient_privilege then null;
  end;
  assert (select count(*) from public.supplier_owed) = 0, 'quán khác không đọc được lý do';
end $$;

reset role;
set local role anon;
do $$ begin
  begin
    perform public.return_damaged('00000000-0000-0000-0000-0000000000a3', 1, '2026-11-10', null, 'x');
    assert false, 'anon không gọi được';
  exception when insufficient_privilege then null;
  end;
end $$;

rollback;
