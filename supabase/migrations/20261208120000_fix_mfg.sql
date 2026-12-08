-- Sửa Ngày sản xuất (S4): Lô đã có NSX ghi nhầm ngày thì chuyển cả Lô hoặc một phần sang ngày đúng.
-- Dùng lại loại 'assign_mfg' (sổ chỉ ghi thêm; Quay lại sổ kho vẫn hủy được) với cột mới from_mfg_date = Lô nguồn.
-- from_mfg_date null: như cũ (lấy từ phần chưa có NSX theo entered_on). Ai đã Thêm NSX được thì Sửa được (cùng RLS).
-- shortcut: máy chủ không kiểm Lô nguồn có đủ số (Lô tính lúc đọc sổ ở app, quá số thì app chỉ chuyển phần còn), như return_damaged.

alter table public.stock_movements
  add column from_mfg_date date,
  add constraint stock_movements_from_mfg_kind
    check (from_mfg_date is null
           or (kind = 'assign_mfg' and entered_on is null and from_mfg_date <> mfg_date));

grant insert (from_mfg_date) on public.stock_movements to authenticated;

-- Nhật ký hiện "Sửa Ngày sản xuất cũ → mới": thêm from_mfg_date vào dữ liệu dòng sổ kho; phần còn lại giữ nguyên bản 20261126100000.
create or replace function public.audit_feed(
  p_branch uuid,
  p_actor uuid default null,
  p_from date default null,
  p_to date default null,
  p_item uuid default null,
  p_limit int default 200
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
     order by a.at desc
     limit v_limit)
    union all
    (select s.created_at, s.created_by, 'stock_movements'::text, s.kind, s.item_id,
            null::jsonb,
            jsonb_build_object('qty', s.qty, 'expected_qty', s.expected_qty, 'mfg_date', s.mfg_date,
                               'from_mfg_date', s.from_mfg_date, 'note', s.note)
     from public.stock_movements s
     where s.branch_id = p_branch
       and (p_actor is null or s.created_by = p_actor)
       and (v_from is null or s.created_at >= v_from)
       and (v_to is null or s.created_at < v_to)
       and (p_item is null or s.item_id = p_item)
     order by s.created_at desc
     limit v_limit)
  ) f
  left join auth.users u on u.id = f.actor
  left join public.items i on i.id = f.item_id
  order by f.logged_at desc
  limit v_limit;
end $$;
