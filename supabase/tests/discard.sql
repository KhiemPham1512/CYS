begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000e', 'e@example.test'),
  ('00000000-0000-0000-0000-00000000000f', 'f@example.test'),
  ('00000000-0000-0000-0000-00000000000d', 'd@example.test');
insert into public.branches (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1');
insert into public.members (branch_id, user_id, is_locked, is_admin) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', false, false),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000f', true, false),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000d', false, true),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000e', false, true);
insert into public.item_groups (id, branch_id, name) values
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1', 'Nhóm A');
insert into public.items (id, branch_id, group_id, name, unit) values
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'Món A', 'Hộp');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);

do $$
declare
  v_qty numeric;
begin
  foreach v_qty in array array[0, -1, 'NaN'::numeric, 100000, null::numeric] loop
    begin
      perform public.discard_stock('00000000-0000-0000-0000-0000000000a3', v_qty, '2026-11-10', null);
      assert false, format('số %s phải bị chặn', v_qty);
    exception when sqlstate '22023' then null;
    end;
  end loop;
  begin
    perform public.discard_stock('00000000-0000-0000-0000-0000000000a3', 1, null, null);
    assert false, 'thiếu Lô phải bị chặn';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.discard_stock('00000000-0000-0000-0000-0000000000a3', 1, '2026-11-10', '2026-11-10');
    assert false, 'hai Lô cùng lúc phải bị chặn';
  exception when sqlstate '22023' then null;
  end;

  perform public.discard_stock('00000000-0000-0000-0000-0000000000a3', 2, '2026-11-10', null);
  perform public.discard_stock('00000000-0000-0000-0000-0000000000a3', 1, null, '2026-11-12');
  assert (select count(*) from public.stock_movements where kind = 'discard' and branch_id = '00000000-0000-0000-0000-0000000000a1') = 2, 'hai dòng sổ';
  assert (select count(*) from public.supplier_owed where branch_id = '00000000-0000-0000-0000-0000000000a1') = 0, 'bỏ hàng không tạo nợ nhà cung cấp';

  begin
    insert into public.stock_movements (branch_id, item_id, kind, qty, mfg_date)
      values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'discard', 1, '2026-11-10');
    assert false, 'không insert thẳng discard';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.stock_movements (branch_id, item_id, kind, qty, voids_id)
      select branch_id, item_id, 'void', 0, id from public.stock_movements where kind = 'discard' and branch_id = '00000000-0000-0000-0000-0000000000a1' limit 1;
    assert false, 'Nhân viên không hủy được dòng bỏ hàng';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e"}', true);
do $$ begin
  assert (select count(*) from public.stock_movements where branch_id = '00000000-0000-0000-0000-0000000000a1') = 0,
    'Quản trị quán khác không đọc được sổ';
  assert (select count(*) from public.items where branch_id = '00000000-0000-0000-0000-0000000000a1') = 0,
    'Quản trị quán khác không đọc được Danh mục';
  begin
    perform public.discard_stock('00000000-0000-0000-0000-0000000000a3', 1, '2026-11-10', null);
    assert false, 'người Chi nhánh khác không bỏ được';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000f"}', true);
do $$ begin
  begin
    perform public.discard_stock('00000000-0000-0000-0000-0000000000a3', 1, '2026-11-10', null);
    assert false, 'tài khoản bị khóa không bỏ được';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d"}', true);
do $$ begin
  assert public.rollback_stock('00000000-0000-0000-0000-0000000000a1', now() - interval '1 hour') = 2,
    'Quản trị quay lại được hai dòng bỏ hàng';
end $$;

select 'ok' as ket_qua;
rollback;
