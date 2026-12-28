alter table public.stock_movements drop constraint stock_movements_kind_check;
alter table public.stock_movements drop constraint stock_movements_mfg_date_kind;
alter table public.stock_movements drop constraint stock_movements_entered_on_kind;
alter table public.stock_movements
  add constraint stock_movements_kind_check
    check (kind in ('count', 'adjust', 'assign_mfg', 'use', 'void', 'receive', 'return_damaged', 'discard')),
  add constraint stock_movements_mfg_date_kind
    check ((kind = 'assign_mfg') = (mfg_date is not null) or kind in ('receive', 'return_damaged', 'discard')),
  add constraint stock_movements_entered_on_kind
    check (entered_on is null or kind in ('assign_mfg', 'return_damaged', 'discard')),
  add constraint stock_movements_discard_one_lot
    check (kind <> 'discard' or (qty > 0 and qty < 100000 and (mfg_date is null) <> (entered_on is null)));

create policy "discard only via function" on public.stock_movements
  as restrictive for insert to authenticated
  with check (kind <> 'discard');

create function public.discard_stock(
  p_item_id uuid, p_qty numeric, p_mfg date, p_entered_on date
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_branch uuid;
begin
  select i.branch_id into v_branch from public.items i where i.id = p_item_id;
  if v_branch is null then raise exception 'Không có món' using errcode = 'P0002'; end if;
  if not private.is_active_member(v_branch) then
    raise exception 'Không có quyền' using errcode = '42501';
  end if;
  if p_qty is null or not (p_qty > 0 and p_qty < 100000) then
    raise exception 'Số lượng không hợp lệ' using errcode = '22023';
  end if;
  if (p_mfg is null) = (p_entered_on is null) then
    raise exception 'Chọn đúng một Lô' using errcode = '22023';
  end if;
  insert into public.stock_movements (branch_id, item_id, kind, qty, mfg_date, entered_on)
    values (v_branch, p_item_id, 'discard', p_qty, p_mfg, p_entered_on);
end $$;

revoke execute on function public.discard_stock(uuid, numeric, date, date) from public, anon;
grant execute on function public.discard_stock(uuid, numeric, date, date) to authenticated;

create or replace function public.rollback_stock(p_branch uuid, p_since timestamptz, p_actor uuid default null)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_batch uuid := gen_random_uuid();
  v_n integer;
begin
  if not private.is_branch_admin(p_branch) then
    raise exception 'Không có quyền' using errcode = '42501';
  end if;
  if p_since is null then
    raise exception 'Thiếu mốc giờ' using errcode = '22023';
  end if;
  insert into public.stock_movements (branch_id, item_id, kind, qty, voids_id, batch_id, note, created_by)
  select s.branch_id, s.item_id, 'void', 0, s.id, v_batch, 'rollback', auth.uid()
  from public.stock_movements s
  where s.branch_id = p_branch
    and s.created_at >= p_since
    and s.kind in ('count', 'adjust', 'assign_mfg', 'use', 'discard')
    and (p_actor is null or s.created_by = p_actor)
    and not exists (select 1 from public.stock_movements v where v.voids_id = s.id)
  order by s.seq;
  get diagnostics v_n = row_count;
  if v_n > 0 then
    insert into public.audit_log (branch_id, actor, table_name, action, new_data)
    values (p_branch, auth.uid(), 'stock_rollback', 'insert',
      jsonb_build_object('batch_id', v_batch, 'since', p_since, 'only_actor', p_actor, 'count', v_n));
  end if;
  return v_n;
end $$;
