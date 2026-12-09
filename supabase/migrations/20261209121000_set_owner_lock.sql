-- Sửa set_owner (20261209120000): hai Quản trị cấp cao bỏ nhau cùng lúc thì cả hai đều qua bước kiểm
-- quyền (khóa hai dòng members khác nhau) và hệ thống mất hết cấp cao. Xếp hàng mọi lần đổi cấp cao
-- bằng advisory lock rồi mới kiểm quyền: người sau thấy mình đã bị bỏ (42501).
-- p_owner null bị từ chối thay vì rơi vào nhánh "bỏ".

create or replace function public.set_owner(p_user uuid, p_owner boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_member public.members;
  v_email text;
begin
  perform pg_advisory_xact_lock(hashtext('public.set_owner'));
  if not public.is_owner() then
    raise exception 'Không có quyền' using errcode = '42501';
  end if;
  if p_owner is null then
    raise exception 'Thiếu thao tác' using errcode = '22023';
  end if;
  if p_user = (select auth.uid()) then
    raise exception 'Không tự đổi quyền Quản trị cấp cao của chính mình' using errcode = '22023';
  end if;
  select * into v_member from public.members where user_id = p_user for update;
  if not found then
    raise exception 'Không tìm thấy Người dùng' using errcode = 'P0002';
  end if;
  if p_owner and v_member.is_locked then
    raise exception 'Tài khoản đang bị khóa' using errcode = '22023';
  end if;
  select u.email into v_email from auth.users u where u.id = p_user;

  if p_owner then
    insert into private.owners (user_id) values (p_user) on conflict do nothing;
    if not found then return; end if;
    insert into public.audit_log (branch_id, actor, table_name, action, new_data)
      values (v_member.branch_id, (select auth.uid()), 'owners', 'insert',
              jsonb_build_object('user_id', p_user, 'email', v_email));
  else
    delete from private.owners where user_id = p_user;
    if not found then return; end if;
    insert into public.audit_log (branch_id, actor, table_name, action, old_data)
      values (v_member.branch_id, (select auth.uid()), 'owners', 'delete',
              jsonb_build_object('user_id', p_user, 'email', v_email));
  end if;
end $$;
revoke execute on function public.set_owner(uuid, boolean) from public, anon;
grant execute on function public.set_owner(uuid, boolean) to authenticated;
