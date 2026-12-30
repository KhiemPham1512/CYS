alter policy "members read in_use" on public.in_use
  using (private.is_active_member(branch_id));
alter policy "active members read groups" on public.item_groups
  using (private.is_active_member(branch_id));
alter policy "active members read items" on public.items
  using (private.is_active_member(branch_id));
alter policy "active members read members" on public.members
  using (private.is_active_member(branch_id));
alter policy "members read order lines" on public.purchase_order_lines
  using (private.is_active_member(branch_id));
alter policy "members read orders" on public.purchase_orders
  using (private.is_active_member(branch_id));
alter policy "members read receipts" on public.purchase_receipts
  using (private.is_active_member(branch_id));
alter policy "members read shift messages" on public.shift_messages
  using (private.is_active_member(branch_id));
alter policy "active members read movements" on public.stock_movements
  using (private.is_active_member(branch_id));
alter policy "members read aliases" on public.supplier_aliases
  using (private.is_active_member(branch_id));
alter policy "members read owed" on public.supplier_owed
  using (private.is_active_member(branch_id));
alter policy "tea_out_select" on public.tea_out_lines
  using (private.is_active_member(branch_id));
