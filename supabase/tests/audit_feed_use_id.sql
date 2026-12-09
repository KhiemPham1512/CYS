-- Kiểm Nhật ký kèm id + voided của dòng sổ kho (migration 20261209100000_audit_feed_use_id). Chạy cả file; rollback ở cuối. Lỗi = assert sai.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'staff@example.test'),
  ('00000000-0000-0000-0000-00000000000e', 'other@example.test');
insert into public.branches (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1');
insert into public.members (branch_id, user_id, is_admin, is_locked) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', true, false),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000b', false, false),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000e', true, false);
insert into public.item_groups (id, branch_id, name) values
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1', 'Nhóm A');
insert into public.items (id, branch_id, group_id, name, unit) values
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'Món A', 'Hộp');

-- Nhân viên Ghi dùng nhầm 2 lần trong hôm nay (dựng bằng quyền chủ DB để cố định id; client không được ghi cột id).
insert into public.stock_movements (id, branch_id, item_id, kind, qty, created_by) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'use', 9, '00000000-0000-0000-0000-00000000000b'),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'use', 5, '00000000-0000-0000-0000-00000000000b');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', true);

do $$ begin
  -- Nhân viên vẫn không đọc được Nhật ký.
  begin
    perform public.audit_feed('00000000-0000-0000-0000-0000000000a1');
    assert false, 'Nhân viên không gọi được audit_feed';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Quản trị quán thấy id và voided = false.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
do $$ begin
  assert (select count(*) from public.audit_feed('00000000-0000-0000-0000-0000000000a1') f
          where f.action = 'use' and f.new_data->>'id' = '00000000-0000-0000-0000-0000000000c1'
            and (f.new_data->>'voided')::boolean = false) = 1, 'dòng Ghi dùng có id, chưa hủy';
end $$;

-- Quản trị hủy Ghi dùng của Nhân viên (policy cũ cho phép, cùng quán, trong ngày) và sửa dòng kia (void + use mới).
insert into public.stock_movements (branch_id, item_id, kind, qty, voids_id) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'void', 0, '00000000-0000-0000-0000-0000000000c1');
insert into public.stock_movements (branch_id, item_id, kind, qty, voids_id) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'void', 0, '00000000-0000-0000-0000-0000000000c2'),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'use', 1, null);

do $$ begin
  assert (select (f.new_data->>'voided')::boolean from public.audit_feed('00000000-0000-0000-0000-0000000000a1') f
          where f.new_data->>'id' = '00000000-0000-0000-0000-0000000000c1') = true, 'đã hủy thì voided = true';
  assert (select count(*) from public.audit_feed('00000000-0000-0000-0000-0000000000a1') f
          where f.action = 'use' and (f.new_data->>'voided')::boolean = false) = 1, 'chỉ còn dòng sửa mới chưa hủy';
  -- Lọc Loại ở máy chủ: Ghi dùng gồm use + void (không rollback); Danh mục là dòng thêm món.
  assert (select count(*) from public.audit_feed('00000000-0000-0000-0000-0000000000a1', p_category => 'use')) = 5, 'Ghi dùng: 3 use + 2 void';
  assert (select count(*) from public.audit_feed('00000000-0000-0000-0000-0000000000a1', p_category => 'use') f
          where f.table_name <> 'stock_movements') = 0, 'Ghi dùng không lẫn bảng khác';
  assert (select count(*) from public.audit_feed('00000000-0000-0000-0000-0000000000a1', p_category => 'stock')) = 0, 'không có dòng Kho';
  assert (select count(*) from public.audit_feed('00000000-0000-0000-0000-0000000000a1', p_category => 'catalog') f
          where f.table_name not in ('items', 'item_groups')) = 0, 'Danh mục chỉ món và nhóm';
  -- Hủy lần hai cùng dòng bị chặn.
  begin
    insert into public.stock_movements (branch_id, item_id, kind, qty, voids_id) values
      ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'void', 0, '00000000-0000-0000-0000-0000000000c1');
    assert false, 'không hủy một Ghi dùng hai lần';
  exception when unique_violation then null;
  end;
end $$;

-- Quản trị quán khác: không xem Nhật ký, không hủy Ghi dùng quán này.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e"}', true);
do $$ begin
  begin
    perform public.audit_feed('00000000-0000-0000-0000-0000000000a1');
    assert false, 'quán khác không xem Nhật ký';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.stock_movements (branch_id, item_id, kind, qty, voids_id) values
      ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'void', 0, '00000000-0000-0000-0000-0000000000c2');
    assert false, 'quán khác không hủy Ghi dùng';
  exception when insufficient_privilege then null; -- RLS chặn trước khi tới chỉ mục unique
  end;
end $$;

rollback;
