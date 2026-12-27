create table public.tea_out_lines (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id) on delete cascade,
  day date not null,
  slot text not null check (slot in ('ca12', 'ca3')),
  item_id uuid not null,
  mfg_date date,
  qty numeric not null check (qty > 0 and qty < 1000),
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  foreign key (branch_id, item_id) references public.items (branch_id, id) on delete cascade,
  unique nulls not distinct (branch_id, day, slot, item_id, mfg_date)
);

alter table public.tea_out_lines enable row level security;
revoke all on public.tea_out_lines from anon, authenticated;
grant select on public.tea_out_lines to authenticated;
create policy tea_out_select on public.tea_out_lines for select to authenticated
  using (private.is_active_member(branch_id));
alter publication supabase_realtime add table public.tea_out_lines;

create function public.save_tea_out(p_branch uuid, p_day date, p_slot text, p_lines jsonb)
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
      or l.qty is null or not (l.qty > 0 and l.qty < 1000) or l.mfg_date > v_today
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
revoke execute on function public.save_tea_out(uuid, date, text, jsonb) from public, anon;
grant execute on function public.save_tea_out(uuid, date, text, jsonb) to authenticated;

drop function public.update_branch(uuid, text, text, text, text, time[]);
create function public.update_branch(
  p_branch uuid, p_name text, p_title text, p_order_zh text, p_stock_zh text, p_shifts time[] default null,
  p_tea_out_zh text default null, p_tea_stock_zh text default null
)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := btrim(p_name);
  v_set jsonb := '{}'::jsonb;
  v_drop text[] := '{}';
  k text;
  v text;
begin
  if not public.is_owner() then
    raise exception 'Không có quyền' using errcode = '42501';
  end if;
  if coalesce(v_name, '') = '' or length(v_name) > 100 then
    raise exception 'Tên Chi nhánh không hợp lệ' using errcode = '22023';
  end if;
  if p_shifts is not null and not private.valid_shifts(p_shifts) then
    raise exception 'Giờ ca không hợp lệ' using errcode = '22023';
  end if;
  for k, v in select * from (values ('title', p_title), ('order_zh', p_order_zh), ('stock_zh', p_stock_zh),
                                    ('tea_out_zh', p_tea_out_zh), ('tea_stock_zh', p_tea_stock_zh)) t loop
    continue when v is null and k like 'tea%';
    v := btrim(coalesce(v, ''));
    if length(v) > 100 then
      raise exception 'Chữ trên tờ quá dài (tối đa 100 ký tự)' using errcode = '22023';
    end if;
    if v = '' then v_drop := v_drop || k; else v_set := v_set || jsonb_build_object(k, v); end if;
  end loop;

  update public.branch_settings
    set branch_name = v_name, sheet = (sheet - v_drop) || v_set, shifts = coalesce(p_shifts, shifts)
    where branch_id = p_branch;
  if not found then
    raise exception 'Không tìm thấy Chi nhánh' using errcode = 'P0002';
  end if;
end $$;
revoke execute on function public.update_branch(uuid, text, text, text, text, time[], text, text) from public, anon;
grant execute on function public.update_branch(uuid, text, text, text, text, time[], text, text) to authenticated;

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
  delete from public.supplier_owed where branch_id = p_branch;
  delete from public.purchase_receipts where branch_id = p_branch;
  delete from public.stock_movements where branch_id = p_branch;
  delete from public.purchase_order_lines where branch_id = p_branch;
  delete from public.purchase_orders where branch_id = p_branch;
  delete from public.in_use where branch_id = p_branch;
  delete from public.read_usage where branch_id = p_branch;
  delete from public.tea_out_lines where branch_id = p_branch;
  insert into public.audit_log (branch_id, actor, table_name, action)
  values (p_branch, auth.uid(), 'branch_reset', 'delete');
end $$;
