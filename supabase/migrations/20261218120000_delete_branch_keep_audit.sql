-- Sửa delete_branch (20261218110000): GIỮ Nhật ký của quán bị xóa (user chốt 08/12: không xóa được dấu vết,
-- như reset_branch_activity). audit_log không có khóa ngoại tới branches nên các dòng còn lại; thêm một dòng
-- "xóa Chi nhánh" ghi tên quán + người xóa để tra bằng SQL sau này.

create or replace function public.delete_branch(p_branch uuid, p_confirm text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
begin
  if not public.is_owner() then
    raise exception 'Không có quyền' using errcode = '42501';
  end if;
  -- Khóa dòng quán: thêm Người dùng vào quán cùng lúc phải chờ rồi hỏng khóa ngoại.
  perform 1 from public.branches where id = p_branch for update;
  if not found then
    raise exception 'Không tìm thấy Chi nhánh' using errcode = 'P0002';
  end if;
  select s.branch_name into v_name from public.branch_settings s where s.branch_id = p_branch;
  if v_name is null or p_confirm is distinct from v_name then
    raise exception 'Gõ đúng tên quán để xác nhận xóa' using errcode = '22023';
  end if;
  if exists (select 1 from public.members m where m.branch_id = p_branch) then
    raise exception 'Quán còn Người dùng: chuyển quán hoặc xóa họ trước' using errcode = '22023';
  end if;
  if exists (select 1 from public.branches b where b.catalog_source = p_branch) then
    raise exception 'Quán khác đang lấy Danh mục từ quán này' using errcode = '22023';
  end if;

  perform public.reset_branch_activity(p_branch, v_name); -- sổ kho, đơn, nhận hàng theo thứ tự khóa ngoại
  delete from public.branches where id = p_branch;
  insert into public.audit_log (branch_id, actor, table_name, action, old_data)
    values (p_branch, (select auth.uid()), 'branches', 'delete',
            jsonb_build_object('branch_name', v_name));
end $$;
