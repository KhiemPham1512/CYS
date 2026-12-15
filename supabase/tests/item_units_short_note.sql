-- Đơn vị phụ của món + Lý do thiếu khi Nhận hàng (migration 20261221100000). Chạy cả file; rollback ở cuối. Lỗi = assert sai. Dữ liệu giả.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'admin-a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'staff-a@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'locked-a@example.test'),
  ('00000000-0000-0000-0000-00000000000e', 'admin-b@example.test');
insert into public.branches (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1');
insert into public.branch_settings (branch_id, branch_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Quán A'),
  ('00000000-0000-0000-0000-0000000000b1', 'Quán B');
insert into public.members (branch_id, user_id, is_admin, is_locked) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', true, false),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000b', false, false),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000c', false, true),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000e', true, false);
insert into public.item_groups (id, branch_id, name) values
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1', 'Nhóm A'),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000b1', 'Nhóm A');
insert into public.items (id, branch_id, group_id, name, unit) values
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'Trà mẫu', 'Bao'),
  ('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b2', 'Trà mẫu', 'Bao');
-- Quán B theo Danh mục quán A.
select private.link_catalog('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1');
insert into public.purchase_orders (id, branch_id, group_id, created_by, placed_at) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000000a', now()),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000000a', now() + interval '1 day');
insert into public.purchase_order_lines (id, order_id, branch_id, item_id, qty) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 2);

do $$ begin
  assert (select units = '[]'::jsonb from public.items where id = '00000000-0000-0000-0000-0000000000a3'), 'units mặc định mảng rỗng';
end $$;

set local role authenticated;

-- Quản trị quán A khai đơn vị phụ; quán theo nhận bản chép.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
update public.items set units = '[{"name":"kg","size":10}]' where id = '00000000-0000-0000-0000-0000000000a3';
do $$ begin
  -- Sai dạng bị chặn.
  begin
    update public.items set units = '{"name":"kg","size":10}' where id = '00000000-0000-0000-0000-0000000000a3';
    assert false, 'units không phải mảng phải bị chặn';
  exception when check_violation then null;
  end;
  begin
    update public.items set units = '[{"name":"kg","size":0}]' where id = '00000000-0000-0000-0000-0000000000a3';
    assert false, 'size 0 phải bị chặn';
  exception when check_violation then null;
  end;
  begin
    update public.items set units = '[{"name":"kg","size":"10"}]' where id = '00000000-0000-0000-0000-0000000000a3';
    assert false, 'size chữ phải bị chặn';
  exception when check_violation then null;
  end;
  begin
    update public.items set units = '[{"size":10}]' where id = '00000000-0000-0000-0000-0000000000a3';
    assert false, 'thiếu name phải bị chặn';
  exception when check_violation then null;
  end;
  begin
    update public.items set units = '[{"name":"2kg","size":10}]' where id = '00000000-0000-0000-0000-0000000000a3';
    assert false, 'name có số phải bị chặn';
  exception when check_violation then null;
  end;
  begin
    update public.items set units = '[{"name":"a","size":1},{"name":"b","size":1},{"name":"c","size":1},{"name":"d","size":1}]'
      where id = '00000000-0000-0000-0000-0000000000a3';
    assert false, 'quá 3 đơn vị phụ phải bị chặn';
  exception when check_violation then null;
  end;
end $$;
reset role;
do $$ begin
  assert (select units = '[{"name":"kg","size":10}]'::jsonb from public.items where id = '00000000-0000-0000-0000-0000000000b3'),
    'quán theo phải nhận units từ Danh mục gốc';
end $$;
set local role authenticated;

-- Nhân viên không sửa được (RLS: cập nhật 0 dòng).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', true);
update public.items set units = '[]' where id = '00000000-0000-0000-0000-0000000000a3';
do $$ begin
  assert (select jsonb_array_length(units) = 1 from public.items where id = '00000000-0000-0000-0000-0000000000a3'),
    'Nhân viên không được sửa units';
end $$;

-- Quản trị quán B không sửa được món quán A.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e"}', true);
update public.items set units = '[]' where id = '00000000-0000-0000-0000-0000000000a3';
do $$ begin
  assert (select count(*) = 0 from public.items where id = '00000000-0000-0000-0000-0000000000a3'), 'quán B không thấy món quán A';
  -- Người quán khác không nhận được kèm Lý do.
  begin
    perform public.receive_order_lines('[{"line_id":"00000000-0000-0000-0000-0000000000e1","received":1,"damaged":0,"mfg":null,"note":"x"}]');
    assert false, 'quán B không nhận được';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Tài khoản bị khóa không nhận được.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c"}', true);
do $$ begin
  begin
    perform public.receive_order_lines('[{"line_id":"00000000-0000-0000-0000-0000000000e1","received":1,"damaged":0,"mfg":null,"note":"x"}]');
    assert false, 'tài khoản bị khóa không nhận được';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Nhân viên quán A nhận thiếu 0,25 bao kèm Lý do.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', true);
do $$ begin
  begin
    perform public.receive_order_lines(jsonb_build_array(jsonb_build_object(
      'line_id', '00000000-0000-0000-0000-0000000000e1', 'received', 1.75, 'damaged', 0, 'mfg', null, 'note', repeat('x', 201))));
    assert false, 'Lý do quá 200 ký tự phải bị chặn';
  exception when sqlstate '22023' then null;
  end;
  perform public.receive_order_lines('[{"line_id":"00000000-0000-0000-0000-0000000000e1","received":1.75,"damaged":0,"mfg":null,"note":"  Bao bị xì  "}]');
  assert (select note = 'Bao bị xì' and short_qty = 0.25 from public.purchase_receipts
          where order_line_id = '00000000-0000-0000-0000-0000000000e1'), 'lưu Lý do đã cắt khoảng trắng và số thiếu';
end $$;

-- App cũ (hàm 4 tham số) vẫn chạy, Lý do để trống.
reset role;
delete from public.supplier_owed where branch_id = '00000000-0000-0000-0000-0000000000a1';
delete from public.stock_movements where branch_id = '00000000-0000-0000-0000-0000000000a1';
delete from public.purchase_receipts where branch_id = '00000000-0000-0000-0000-0000000000a1';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', true);
do $$ begin
  perform public.receive_order_line('00000000-0000-0000-0000-0000000000e1', 2, 0, null);
  assert (select note is null from public.purchase_receipts where order_line_id = '00000000-0000-0000-0000-0000000000e1'),
    'hàm 4 tham số vẫn nhận, note null';
end $$;

reset role;
select 'ALL PASS' as result;
rollback;
