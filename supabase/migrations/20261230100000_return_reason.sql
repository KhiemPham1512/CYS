-- Lý do hàng hư khi Trả hàng hư. p_note mặc định null để app 1.0.28 (gọi 4 tham số) vẫn chạy.
-- Đường lùi: drop function public.return_damaged(uuid, numeric, date, date, text); tạo lại bản ở 20261118140000;
-- alter table public.supplier_owed drop column note.
alter table public.supplier_owed add column note text check (char_length(note) <= 200);

drop function public.return_damaged(uuid, numeric, date, date);

create function public.return_damaged(
  p_item_id uuid, p_qty numeric, p_mfg date, p_entered_on date, p_note text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_branch uuid;
  v_note text := nullif(btrim(p_note), '');
begin
  select i.branch_id into v_branch from public.items i where i.id = p_item_id;
  if v_branch is null then raise exception 'Không có món' using errcode = 'P0002'; end if;
  if not private.is_active_member(v_branch) then
    raise exception 'Không có quyền' using errcode = '42501';
  end if;
  if p_qty is null or p_qty <= 0 then
    raise exception 'Số lượng không hợp lệ' using errcode = '22023';
  end if;
  if (p_mfg is null) = (p_entered_on is null) then
    raise exception 'Chọn đúng một Lô' using errcode = '22023';
  end if;
  if char_length(v_note) > 200 then
    raise exception 'Lý do tối đa 200 ký tự' using errcode = '22023';
  end if;
  insert into public.stock_movements (branch_id, item_id, kind, qty, mfg_date, entered_on)
    values (v_branch, p_item_id, 'return_damaged', p_qty, p_mfg, p_entered_on);
  insert into public.supplier_owed (branch_id, item_id, kind, qty, note)
    values (v_branch, p_item_id, 'damaged', p_qty, v_note);
end $$;

revoke all on function public.return_damaged(uuid, numeric, date, date, text) from public, anon;
grant execute on function public.return_damaged(uuid, numeric, date, date, text) to authenticated;
