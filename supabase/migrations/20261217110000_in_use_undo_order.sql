-- Sửa 20261217100000: hủy nhiều lần dùng cùng lệnh (Hoàn tác loạt của Quản trị) thì xử lý lần dùng mới nhất trước,
-- để mỗi lần gỡ một tầng thay thế (khui B thay A thay chai cũ → gỡ B mở A, rồi gỡ A mở chai cũ).
-- shortcut: Khôi phục lại loạt đã hoàn tác (restore_rollback xóa dòng void) không khui lại Đang dùng đã gỡ; bấm − lại nếu cần.
create or replace function private.in_use_undo()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  r record;
  v_replaced uuid;
begin
  for r in
    select v.voids_id, v.branch_id, v.item_id,
      (select u.id from new_rows u
       where u.kind = 'use' and u.branch_id = v.branch_id and u.item_id = v.item_id
       order by u.seq desc limit 1) as next_use
    from new_rows v
    left join public.stock_movements used on used.id = v.voids_id
    where v.kind = 'void' and v.voids_id is not null
    order by used.seq desc
  loop
    if r.next_use is not null then
      -- Sửa số: món vẫn đang dùng, chuyển liên kết để lần hủy sau vẫn hoàn lại được.
      update public.in_use set use_id = r.next_use where use_id = r.voids_id and branch_id = r.branch_id;
    else
      v_replaced := null;
      delete from public.in_use
      where use_id = r.voids_id and branch_id = r.branch_id and ended_at is null
      returning replaced_id into v_replaced;
      -- Chỉ mở lại chai bị thay tự động; chai đã bấm Hết tay ('manual') thì giữ nguyên.
      if v_replaced is not null then
        update public.in_use set ended_at = null, ended_reason = 'manual'
        where id = v_replaced and ended_reason = 'replaced'
          and not exists (
            select 1 from public.in_use o
            where o.branch_id = r.branch_id and o.item_id = r.item_id and o.ended_at is null
          );
      end if;
    end if;
  end loop;
  return null;
end $$;
