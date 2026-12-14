-- Hủy Ghi dùng thì hoàn lại Đang dùng: bấm − nhầm (khui chai mới, chai cũ Hết 'replaced') rồi + / Hủy
-- → xóa dòng khui nhầm, mở lại chai cũ đúng ngày khui cũ. Sửa số (hủy + ghi mới cùng lệnh) thì giữ Đang dùng.
-- use_id: lần Ghi dùng đã khui dòng này (app gửi; Kiểm kho không có). replaced_id: dòng cũ mà dòng này thay (máy chủ đặt).
alter table public.in_use
  add column use_id uuid references public.stock_movements (id) on delete set null,
  add column replaced_id uuid references public.in_use (id) on delete set null;
create index in_use_use_id on public.in_use (use_id) where use_id is not null;
grant insert (use_id) on public.in_use to authenticated;

-- Thay bản 20261208110000: thêm kiểm use_id và ghi lại dòng bị thay.
create or replace function private.in_use_replace()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- use_id phải là Ghi dùng của đúng món, đúng quán (RLS của lệnh insert đã buộc là quán của người gọi).
  if new.use_id is not null and not exists (
    select 1 from public.stock_movements m
    where m.id = new.use_id and m.kind = 'use' and m.branch_id = new.branch_id and m.item_id = new.item_id
  ) then
    raise exception 'in_use: use_id không hợp lệ' using errcode = '22023';
  end if;
  new.replaced_id := null;
  update public.in_use set ended_at = now(), ended_reason = 'replaced'
  where branch_id = new.branch_id and item_id = new.item_id and ended_at is null
  returning id into new.replaced_id;
  return new;
end $$;

create function private.in_use_undo()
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
    where v.kind = 'void' and v.voids_id is not null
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
revoke all on function private.in_use_undo() from public;

create trigger stock_movements_in_use_undo after insert on public.stock_movements
  referencing new table as new_rows
  for each statement execute function private.in_use_undo();
