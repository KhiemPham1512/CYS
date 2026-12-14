-- Xóa Chi nhánh + tên Chi nhánh không trùng (migration 20261218110000).
-- Chạy cả file; rollback ở cuối. Lỗi = assert sai. Dữ liệu giả hoàn toàn.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000007f0', 'owner@example.test'),
  ('00000000-0000-0000-0000-0000000007f1', 'admin-a@example.test');
insert into public.branches (id) values
  ('00000000-0000-0000-0000-0000000007fa'),
  ('00000000-0000-0000-0000-0000000007fb');
insert into public.branch_settings (branch_id, branch_name) values
  ('00000000-0000-0000-0000-0000000007fa', 'Quán Thử A'),
  ('00000000-0000-0000-0000-0000000007fb', 'Quán Thử B');
insert into public.members (branch_id, user_id, is_admin) values
  ('00000000-0000-0000-0000-0000000007fa', '00000000-0000-0000-0000-0000000007f1', true);
insert into private.owners (user_id) values ('00000000-0000-0000-0000-0000000007f0');
insert into public.item_groups (id, branch_id, name) values
  ('00000000-0000-0000-0000-0000000007a2', '00000000-0000-0000-0000-0000000007fb', 'Nhóm B');
insert into public.items (id, branch_id, group_id, name, unit) values
  ('00000000-0000-0000-0000-0000000007a3', '00000000-0000-0000-0000-0000000007fb', '00000000-0000-0000-0000-0000000007a2', 'Món B', 'Hộp');
insert into public.stock_movements (branch_id, item_id, kind, qty, created_by) values
  ('00000000-0000-0000-0000-0000000007fb', '00000000-0000-0000-0000-0000000007a3', 'count', 5, '00000000-0000-0000-0000-0000000007f1');

set local role authenticated;

-- Quản trị quán: không xóa được quán nào.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000007f1"}', true);
do $$ begin
  begin
    perform public.delete_branch('00000000-0000-0000-0000-0000000007fb', 'Quán Thử B');
    assert false, 'Quản trị quán không xóa Chi nhánh';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000007f0"}', true);
do $$
declare v_new uuid;
begin
  -- Tên trùng (khác hoa thường, thừa khoảng trắng) bị chặn ở cả tạo và sửa; giữ nguyên tên mình thì được.
  begin
    perform public.create_branch('  quán thử a ', '00000000-0000-0000-0000-0000000007fb');
    assert false, 'tạo trùng tên bị chặn';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.update_branch('00000000-0000-0000-0000-0000000007fb', 'QUÁN THỬ A', '', '', '');
    assert false, 'đổi sang tên quán khác bị chặn';
  exception when invalid_parameter_value then null; end;
  perform public.update_branch('00000000-0000-0000-0000-0000000007fb', 'Quán Thử B', '', '', '');

  -- Quán còn Người dùng, gõ sai tên, quán không có: bị chặn.
  begin
    perform public.delete_branch('00000000-0000-0000-0000-0000000007fa', 'Quán Thử A');
    assert false, 'quán còn Người dùng không xóa được';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.delete_branch('00000000-0000-0000-0000-0000000007fb', 'quán thử b');
    assert false, 'gõ sai tên không xóa được';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.delete_branch('00000000-0000-0000-0000-0000000007fb', null);
    assert false, 'thiếu tên xác nhận không xóa được';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.delete_branch('00000000-0000-0000-0000-0000000007ff', 'Quán Thử B');
    assert false, 'quán không có báo không tìm thấy';
  exception when no_data_found then null; end;

  -- Quán là Danh mục gốc của quán khác: không xóa được.
  v_new := public.create_branch('Quán Con', '00000000-0000-0000-0000-0000000007fb');
  begin
    perform public.delete_branch('00000000-0000-0000-0000-0000000007fb', 'Quán Thử B');
    assert false, 'quán đang là Danh mục gốc không xóa được';
  exception when invalid_parameter_value then null; end;

  -- Xóa quán con rồi quán gốc: mất hết dữ liệu và Nhật ký của quán.
  perform public.delete_branch(v_new, 'Quán Con');
  perform public.delete_branch('00000000-0000-0000-0000-0000000007fb', 'Quán Thử B');
end $$;

reset role;
do $$ begin
  assert not exists (select 1 from public.branches
                     where id = '00000000-0000-0000-0000-0000000007fb'), 'đã xóa quán';
  assert not exists (select 1 from public.items
                     where branch_id = '00000000-0000-0000-0000-0000000007fb'), 'đã xóa món';
  assert not exists (select 1 from public.stock_movements
                     where branch_id = '00000000-0000-0000-0000-0000000007fb'), 'đã xóa sổ kho';
  assert not exists (select 1 from public.audit_log
                     where branch_id = '00000000-0000-0000-0000-0000000007fb'), 'đã xóa Nhật ký quán';
  assert exists (select 1 from public.branches
                 where id = '00000000-0000-0000-0000-0000000007fa'), 'quán khác còn nguyên';
end $$;

select 'ALL PASS' as result;
rollback;
