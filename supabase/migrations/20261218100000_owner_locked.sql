-- Quản trị cấp cao bị khóa mất quyền cấp cao ngay: trước đây is_owner() chỉ xem private.owners nên
-- JWT cũ còn hạn vẫn gọi được RPC/RLS cấp cao tới khi hết phiên. Một người tối đa một dòng members
-- (members_one_branch_idx); cấp cao không có dòng members vẫn là cấp cao.
-- user_is_owner(uuid) giữ nguyên: Quản trị quán vẫn không đụng được tài khoản cấp cao đang bị khóa.

create or replace function public.is_owner()
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.owners o where o.user_id = (select auth.uid()))
     and not exists (select 1 from public.members m
                     where m.user_id = (select auth.uid()) and m.is_locked);
$$;
