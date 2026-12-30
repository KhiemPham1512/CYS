create function private.my_branch_ids()
returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.branch_id from public.members m
    where m.user_id = (select auth.uid()) and not m.is_locked
  union
  select b.id from public.branches b where (select public.is_owner());
$$;
revoke all on function private.my_branch_ids() from public, anon;
grant execute on function private.my_branch_ids() to authenticated;

alter policy "members read in_use" on public.in_use
  using (branch_id in (select private.my_branch_ids()));
alter policy "active members read groups" on public.item_groups
  using (branch_id in (select private.my_branch_ids()));
alter policy "active members read items" on public.items
  using (branch_id in (select private.my_branch_ids()));
alter policy "active members read members" on public.members
  using (branch_id in (select private.my_branch_ids()));
alter policy "members read order lines" on public.purchase_order_lines
  using (branch_id in (select private.my_branch_ids()));
alter policy "members read orders" on public.purchase_orders
  using (branch_id in (select private.my_branch_ids()));
alter policy "members read receipts" on public.purchase_receipts
  using (branch_id in (select private.my_branch_ids()));
alter policy "members read shift messages" on public.shift_messages
  using (branch_id in (select private.my_branch_ids()));
alter policy "active members read movements" on public.stock_movements
  using (branch_id in (select private.my_branch_ids()));
alter policy "members read aliases" on public.supplier_aliases
  using (branch_id in (select private.my_branch_ids()));
alter policy "members read owed" on public.supplier_owed
  using (branch_id in (select private.my_branch_ids()));
alter policy "tea_out_select" on public.tea_out_lines
  using (branch_id in (select private.my_branch_ids()));

create index purchase_order_lines_branch_idx on public.purchase_order_lines (branch_id, id);
create index purchase_receipts_branch_idx on public.purchase_receipts (branch_id, id);
