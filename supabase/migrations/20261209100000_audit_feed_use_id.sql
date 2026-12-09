-- Trang Quản trị gọn: Nhật ký lọc theo Loại ở máy chủ (p_category) và dòng sổ kho kèm id + voided để sửa/hủy Ghi dùng bấm nhầm.
-- Lọc Loại phải ở máy chủ: feed chỉ trả 200 dòng mới nhất, lọc ở máy thì Ghi dùng bị các dòng Kiểm kho đẩy ra ngoài.
-- Quyền hủy/sửa vẫn do policy "void only today's use" (cùng quán, Ghi dùng hôm nay); audit_feed vẫn chỉ Quản trị gọi được.
-- Loại (khớp AUDIT_CATEGORIES ở src/admin/auditView.ts): use, stock, order, catalog, account. Đổi chữ ký nên drop rồi tạo lại.
drop function public.audit_feed(uuid, uuid, date, date, uuid, int);

create function public.audit_feed(
  p_branch uuid,
  p_actor uuid default null,
  p_from date default null,
  p_to date default null,
  p_item uuid default null,
  p_limit int default 200,
  p_category text default null
) returns table (
  logged_at timestamptz,
  actor uuid,
  actor_email text,
  table_name text,
  action text,
  item_id uuid,
  item_name text,
  old_data jsonb,
  new_data jsonb
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_limit int := least(coalesce(p_limit, 200), 500);
  -- Ngày lọc tính giờ Việt Nam: đổi thành mốc thời gian một lần để dùng được chỉ mục.
  v_from timestamptz := (p_from::timestamp at time zone 'Asia/Ho_Chi_Minh');
  v_to timestamptz := ((p_to + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh');
begin
  if not private.is_branch_admin(p_branch) then
    raise exception 'Không có quyền' using errcode = '42501';
  end if;
  return query
  select f.logged_at, f.actor, u.email::text, f.table_name, f.action, f.item_id, i.name, f.old_data, f.new_data
  from (
    (select a.at as logged_at, a.actor as actor, a.table_name as table_name, a.action as action,
            a.item_id as item_id, a.old_data as old_data, a.new_data as new_data
     from public.audit_log a
     where a.branch_id = p_branch
       and (p_actor is null or a.actor = p_actor)
       and (v_from is null or a.at >= v_from)
       and (v_to is null or a.at < v_to)
       and (p_item is null or a.item_id = p_item)
       and (p_category is null or p_category = case
             when a.table_name in ('stock_rollback', 'branch_reset') then 'stock'
             when a.table_name in ('purchase_order_lines', 'purchase_receipts') then 'order'
             when a.table_name in ('items', 'item_groups') then 'catalog'
             else 'account' end)
     order by a.at desc
     limit v_limit)
    union all
    (select s.created_at, s.created_by, 'stock_movements'::text, s.kind, s.item_id,
            null::jsonb,
            jsonb_build_object('qty', s.qty, 'expected_qty', s.expected_qty, 'mfg_date', s.mfg_date,
                               'from_mfg_date', s.from_mfg_date, 'note', s.note,
                               'id', s.id,
                               'voided', exists (select 1 from public.stock_movements v where v.voids_id = s.id))
     from public.stock_movements s
     where s.branch_id = p_branch
       and (p_actor is null or s.created_by = p_actor)
       and (v_from is null or s.created_at >= v_from)
       and (v_to is null or s.created_at < v_to)
       and (p_item is null or s.item_id = p_item)
       and (p_category is null or p_category = case
             when s.kind = 'use' or (s.kind = 'void' and s.note is distinct from 'rollback') then 'use'
             when s.kind = 'receive' then 'order'
             else 'stock' end)
     order by s.created_at desc
     limit v_limit)
  ) f
  left join auth.users u on u.id = f.actor
  left join public.items i on i.id = f.item_id
  order by f.logged_at desc
  limit v_limit;
end $$;

revoke execute on function public.audit_feed(uuid, uuid, date, date, uuid, int, text) from public, anon;
grant execute on function public.audit_feed(uuid, uuid, date, date, uuid, int, text) to authenticated;
