-- Kiểm Sửa Ngày sản xuất (migration 20261208120000_fix_mfg). Chạy cả file (SQL editor hoặc MCP execute_sql); rollback ở cuối. Lỗi = assert sai.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'staff@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'locked@example.test');
insert into public.branches (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1');
insert into public.members (branch_id, user_id, is_admin, is_locked) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', true, false),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000b', false, false),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000c', false, true);
insert into public.item_groups (id, branch_id, name) values
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1', 'Nhóm A'),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000b1', 'Nhóm B');
insert into public.items (id, branch_id, group_id, name, unit) values
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'Món A', 'Hộp'),
  ('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b2', 'Món B', 'Hộp');

set local role authenticated;

-- Nhân viên sửa được NSX của món quán mình (cùng quyền với Thêm NSX).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', true);
insert into public.stock_movements (branch_id, item_id, kind, qty, mfg_date, from_mfg_date)
  values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'assign_mfg', 2, '2026-10-28', '2026-10-18');

do $$ begin
  -- Ràng buộc dữ liệu.
  begin
    insert into public.stock_movements (branch_id, item_id, kind, qty, from_mfg_date)
      values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'count', 1, '2026-10-18');
    assert false, 'from_mfg_date chỉ dành cho assign_mfg';
  exception when check_violation then null;
  end;
  begin
    insert into public.stock_movements (branch_id, item_id, kind, qty, mfg_date, from_mfg_date)
      values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'assign_mfg', 1, '2026-10-18', '2026-10-18');
    assert false, 'ngày mới phải khác ngày cũ';
  exception when check_violation then null;
  end;
  begin
    insert into public.stock_movements (branch_id, item_id, kind, qty, mfg_date, from_mfg_date, entered_on)
      values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'assign_mfg', 1, '2026-10-28', '2026-10-18', '2026-11-01');
    assert false, 'không vừa lấy từ Lô có NSX vừa từ phần chưa có NSX';
  exception when check_violation then null;
  end;
  -- Quán khác: bị chặn.
  begin
    insert into public.stock_movements (branch_id, item_id, kind, qty, mfg_date, from_mfg_date)
      values ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b3', 'assign_mfg', 1, '2026-10-28', '2026-10-18');
    assert false, 'không sửa NSX ở Chi nhánh khác';
  exception when insufficient_privilege then null;
  end;
  -- Nhân viên không đọc được Nhật ký.
  begin
    perform public.audit_feed('00000000-0000-0000-0000-0000000000a1');
    assert false, 'Nhân viên không đọc Nhật ký';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Tài khoản bị khóa: bị chặn.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c"}', true);
do $$ begin
  begin
    insert into public.stock_movements (branch_id, item_id, kind, qty, mfg_date, from_mfg_date)
      values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'assign_mfg', 1, '2026-10-28', '2026-10-18');
    assert false, 'tài khoản bị khóa không được ghi';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Quản trị quán thấy dòng sửa trong Nhật ký kèm ngày cũ.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
do $$ begin
  assert (select count(*) from public.audit_feed('00000000-0000-0000-0000-0000000000a1') f
          where f.action = 'assign_mfg'
            and f.new_data->>'from_mfg_date' = '2026-10-18'
            and f.new_data->>'mfg_date' = '2026-10-28') = 1, 'Nhật ký có from_mfg_date';
end $$;

rollback;
