-- S8 mốc bảo mật (08/12): siết đầu vào, quyền thừa, quyền Danh mục, xóa dữ liệu phát sinh, người làm trong Nhật ký của admin-users.
-- 1) Cột số lượng numeric nhận 'NaN'/'Infinity' (NaN >= 0 là đúng trong Postgres) → làm hỏng tổng tồn.
--    abs(x) < 1e9 loại cả NaN lẫn Infinity; số thật của quán chỉ tới vài nghìn.
-- 2) Chuỗi tự do không giới hạn độ dài → chặn ghi hàng MB mỗi dòng.
-- 3) Quyền mặc định thừa: truncate/references/trigger (truncate bỏ qua RLS); undo_receipts còn cấp cho anon.
-- Đường lùi: drop các constraint *_finite / *_len; grant lại quyền đã revoke; tạo lại policy "active members add/edit" cũ
-- (20261118010000_catalog.sql); reset_branch_activity bản cũ ở 20261123100000_admin_tools.sql; drop admin_member_write.

alter table public.purchase_order_lines add constraint purchase_order_lines_qty_finite check (abs(qty) < 1e9);
alter table public.purchase_receipts add constraint purchase_receipts_qty_finite
  check (abs(good_qty) < 1e9 and abs(damaged_qty) < 1e9 and abs(short_qty) < 1e9);
alter table public.stock_movements add constraint stock_movements_qty_finite
  check (abs(qty) < 1e9 and abs(expected_qty) < 1e9);
alter table public.supplier_owed add constraint supplier_owed_qty_finite check (abs(qty) < 1e9);

alter table public.stock_movements add constraint stock_movements_note_len check (char_length(note) <= 500);
alter table public.items add constraint items_name_len check (char_length(name) <= 200);
alter table public.item_groups add constraint item_groups_name_len check (char_length(name) <= 200);
alter table public.supplier_aliases add constraint supplier_aliases_alias_key_len check (char_length(alias_key) <= 200);

revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke truncate, references, trigger on tables from anon, authenticated;

revoke execute on function public.undo_receipts(uuid[]) from public, anon;

-- 4) Danh mục: chỉ Quản trị quán (và cấp cao) thêm/sửa món, Nhóm (GLOSSARY "Danh mục"; user chốt 08/12).
--    Nhân viên vẫn đọc. Trigger definer (link_catalog, sheet_admin_only...) không bị ảnh hưởng.
drop policy "active members add groups" on public.item_groups;
drop policy "active members edit groups" on public.item_groups;
drop policy "active members add items" on public.items;
drop policy "active members edit items" on public.items;
create policy "admins add groups" on public.item_groups
  for insert to authenticated with check (private.is_branch_admin(branch_id));
create policy "admins edit groups" on public.item_groups
  for update to authenticated using (private.is_branch_admin(branch_id)) with check (private.is_branch_admin(branch_id));
create policy "admins add items" on public.items
  for insert to authenticated with check (private.is_branch_admin(branch_id));
create policy "admins edit items" on public.items
  for update to authenticated using (private.is_branch_admin(branch_id)) with check (private.is_branch_admin(branch_id));

-- 5) Xóa dữ liệu phát sinh: chỉ cấp cao, và GIỮ Nhật ký (không xóa được dấu vết; user chốt 08/12).
create or replace function public.reset_branch_activity(p_branch uuid, p_confirm text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then
    raise exception 'Không có quyền' using errcode = '42501';
  end if;
  if p_confirm is null or p_confirm is distinct from
     (select s.branch_name from public.branch_settings s where s.branch_id = p_branch) then
    raise exception 'Tên Chi nhánh không khớp' using errcode = '22023';
  end if;
  -- Thứ tự theo khóa ngoại: hàng thiếu → phiếu nhận → sổ kho (trỏ dòng đơn) → dòng đơn → đơn.
  delete from public.supplier_owed where branch_id = p_branch;
  delete from public.purchase_receipts where branch_id = p_branch;
  delete from public.stock_movements where branch_id = p_branch;
  delete from public.purchase_order_lines where branch_id = p_branch;
  delete from public.purchase_orders where branch_id = p_branch;
  delete from public.in_use where branch_id = p_branch;
  delete from public.read_usage where branch_id = p_branch;
  insert into public.audit_log (branch_id, actor, table_name, action)
  values (p_branch, auth.uid(), 'branch_reset', 'delete');
end $$;

-- 6) Edge Function admin-users ghi bằng service role nên auth.uid() rỗng → Nhật ký mất "ai làm".
--    Trigger lấy người làm từ cys.actor khi không có auth.uid(); chỉ RPC dưới (service_role) đặt biến này.
--    Người dùng thường luôn có auth.uid() nên không giả được người làm.
create or replace function private.audit_row()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) - 'updated_at' - 'created_at' end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) - 'updated_at' - 'created_at' end;
  v_row jsonb := coalesce(v_new, v_old);
begin
  if tg_op = 'UPDATE' and v_old = v_new then return new; end if; -- chỉ đổi updated_at: không ghi
  insert into public.audit_log (branch_id, actor, table_name, action, item_id, old_data, new_data)
    values (
      (v_row ->> 'branch_id')::uuid,
      coalesce(auth.uid(), nullif(current_setting('cys.actor', true), '')::uuid),
      tg_table_name,
      lower(tg_op),
      case when tg_table_name = 'items' then (v_row ->> 'id')::uuid end,
      v_old,
      v_new
    );
  return coalesce(new, old);
end $$;

-- p_op: 'create' (thêm thành viên), 'update' (đổi is_admin/is_locked, null = giữ), 'password' (chỉ ghi Nhật ký).
-- Quyền đã kiểm ở Edge Function (vai trò người gọi, cùng Chi nhánh); hàm này chỉ cho service_role.
create function public.admin_member_write(
  p_actor uuid, p_op text, p_branch uuid, p_user uuid,
  p_is_admin boolean default null, p_is_locked boolean default null
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_actor is null or p_op not in ('create', 'update', 'password') then
    raise exception 'Yêu cầu không hợp lệ' using errcode = '22023';
  end if;
  perform set_config('cys.actor', p_actor::text, true);
  if p_op = 'create' then
    insert into public.members (branch_id, user_id, is_admin)
      values (p_branch, p_user, coalesce(p_is_admin, false));
  elsif p_op = 'update' then
    update public.members
      set is_admin = coalesce(p_is_admin, is_admin), is_locked = coalesce(p_is_locked, is_locked)
      where branch_id = p_branch and user_id = p_user;
    if not found then
      raise exception 'Không tìm thấy Người dùng trong Chi nhánh' using errcode = 'P0002';
    end if;
  else
    insert into public.audit_log (branch_id, actor, table_name, action, new_data)
      values (p_branch, p_actor, 'password_reset', 'update', jsonb_build_object('user_id', p_user));
  end if;
end $$;
revoke execute on function public.admin_member_write(uuid, text, uuid, uuid, boolean, boolean) from public, anon, authenticated;
grant execute on function public.admin_member_write(uuid, text, uuid, uuid, boolean, boolean) to service_role;
