create or replace function public.save_tea_out(p_branch uuid, p_day date, p_slot text, p_lines jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if not private.is_active_member(p_branch) then
    raise exception 'Không có quyền' using errcode = '42501';
  end if;
  if p_day is null or p_day < v_today - 1 or p_day > v_today then
    raise exception 'Chỉ sửa được phiếu hôm nay hoặc hôm qua' using errcode = '22023';
  end if;
  if p_slot is null or p_slot not in ('ca12', 'ca3')
     or p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) > 20 then
    raise exception 'Phiếu không hợp lệ' using errcode = '22023';
  end if;
  if exists (
    select 1
    from jsonb_to_recordset(p_lines) as l(item_id uuid, mfg_date date, qty numeric)
    left join public.items i on i.id = l.item_id and i.branch_id = p_branch
    where i.id is null or i.sheet ->> 'tea' is distinct from 'true'
      or l.qty is null or not (l.qty > 0 and l.qty < 1000) or l.mfg_date is null or l.mfg_date > p_day
  ) then
    raise exception 'Món, số lượng hoặc Ngày sản xuất không hợp lệ' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_lines) as l(item_id uuid)
    group by l.item_id having count(*) > 2
  ) then
    raise exception 'Mỗi món tối đa 2 Ngày sản xuất' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_branch::text || p_day::text || p_slot, 0));
  delete from public.tea_out_lines where branch_id = p_branch and day = p_day and slot = p_slot;
  insert into public.tea_out_lines (branch_id, day, slot, item_id, mfg_date, qty)
    select p_branch, p_day, p_slot, l.item_id, l.mfg_date, l.qty
    from jsonb_to_recordset(p_lines) as l(item_id uuid, mfg_date date, qty numeric);
exception when unique_violation then
  raise exception 'Mỗi Ngày sản xuất chỉ ghi một dòng' using errcode = '22023';
end $$;
