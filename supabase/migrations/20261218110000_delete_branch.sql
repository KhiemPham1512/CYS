-- Quản trị cấp cao xóa Chi nhánh + tên Chi nhánh không trùng.
-- Xóa: chỉ quán không còn Người dùng (chuyển quán/xóa họ trước) và không là Danh mục gốc của quán khác;
-- gõ đúng tên quán để xác nhận. Xóa sạch dữ liệu quán (khóa ngoại cascade).
-- Bản này còn xóa Nhật ký của quán: đã sửa ở 20261218120000 (giữ Nhật ký).
-- shortcut: ảnh Bàn giao ca trong bucket shift-images không xóa được bằng SQL (protect_delete) nên ở lại;
-- quán không còn ai thì không ai dọn. Nặng thì xóa thư mục <branch_id>/ trong Storage bằng tay.

create function private.branch_name_unique()
returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.branch_settings s
             where lower(btrim(s.branch_name)) = lower(btrim(new.branch_name))
               and s.branch_id <> new.branch_id) then
    raise exception 'Đã có Chi nhánh tên này' using errcode = '22023';
  end if;
  return new;
end $$;
revoke all on function private.branch_name_unique() from public;

create trigger branch_settings_name_unique
  before insert or update of branch_name on public.branch_settings
  for each row execute function private.branch_name_unique();
-- Chặn hai lệnh tạo/sửa cùng lúc lọt qua trigger.
create unique index branch_settings_name_unique_idx
  on public.branch_settings (lower(btrim(branch_name)));

create function public.delete_branch(p_branch uuid, p_confirm text)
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
  delete from public.audit_log where branch_id = p_branch;
end $$;
revoke execute on function public.delete_branch(uuid, text) from public, anon;
grant execute on function public.delete_branch(uuid, text) to authenticated;
