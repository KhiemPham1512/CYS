-- 1) Đơn vị phụ của món (GLOSSARY "Đơn vị phụ"): [{name, size}] nghĩa là 1 <items.unit> = size <name>
--    (vd. 1 Bao = 10 kg, 1 Thùng = 20 Cây). Tồn vẫn lưu theo đơn vị chính; app đổi khi gõ "2,5kg" / "3 cây".
-- 2) Lý do thiếu khi Nhận hàng: purchase_receipts.note (ô Hàng hư ở app bỏ, hư ghi vào Thiếu kèm lý do).
-- Đường lùi (đúng thứ tự): chạy lại phần hàm của 20261212100000 (sync_item, create_branch), 20261128100000 (hàm 4 tham
--   số) và 20261220100000 (receive_order_lines); rồi drop function public.receive_order_line(uuid, numeric, numeric, date,
--   text); cuối cùng alter table public.items drop column units; alter table public.purchase_receipts drop column note.
-- shortcut: DB chỉ kiểm dạng units (mảng, tên, size), không kiểm trùng tên hay tên "t"; app kiểm (parseUnits), chỉ Quản trị ghi được.

alter table public.items add column units jsonb not null default '[]'::jsonb;
alter table public.items add constraint items_units_shape check (
  jsonb_typeof(units) = 'array'
  and jsonb_array_length(units) <= 3
  and octet_length(units::text) <= 400
  and not jsonb_path_exists(units, '$[*] ? (!(@.name.type() == "string" && @.name like_regex "^[^0-9+%()]{1,12}$" && @.size.type() == "number" && @.size > 0 && @.size <= 100000))')
);

alter table public.purchase_receipts add column note text;
alter table public.purchase_receipts add constraint purchase_receipts_note_len
  check (note is null or char_length(note) between 1 and 200);

-- Chép units sang quán theo (bản trước: 20261212100000_items_storage.sql).
create or replace function private.sync_item()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.items (
    branch_id, source_id, group_id, name, name_zh, unit, unit_zh, case_size, track_mfg_date, shelf_life,
    shelf_life_from_receipt_days, shelf_life_after_open, record_by_percent, is_hidden,
    shelf_life_unit, shelf_life_after_open_unit, sort_order, sheet, skip_count, track_in_use, storage, units
  )
    select b.id, new.id, g.id, new.name, new.name_zh, new.unit, new.unit_zh, new.case_size, new.track_mfg_date,
      new.shelf_life, new.shelf_life_from_receipt_days, new.shelf_life_after_open, new.record_by_percent,
      new.is_hidden, new.shelf_life_unit, new.shelf_life_after_open_unit, new.sort_order, new.sheet, new.skip_count,
      new.track_in_use, new.storage, new.units
    from public.branches b
    join public.item_groups g on g.branch_id = b.id and g.source_id = new.group_id
    where b.catalog_source = new.branch_id
  on conflict (branch_id, source_id) do update set
    group_id = excluded.group_id, name = excluded.name, name_zh = excluded.name_zh, unit = excluded.unit,
    unit_zh = excluded.unit_zh, case_size = excluded.case_size, track_mfg_date = excluded.track_mfg_date,
    shelf_life = excluded.shelf_life, shelf_life_from_receipt_days = excluded.shelf_life_from_receipt_days,
    shelf_life_after_open = excluded.shelf_life_after_open, record_by_percent = excluded.record_by_percent,
    is_hidden = excluded.is_hidden, shelf_life_unit = excluded.shelf_life_unit,
    shelf_life_after_open_unit = excluded.shelf_life_after_open_unit, sort_order = excluded.sort_order,
    sheet = excluded.sheet, skip_count = excluded.skip_count, track_in_use = excluded.track_in_use,
    storage = excluded.storage, units = excluded.units;
  return null;
end $$;

-- Tạo Chi nhánh: như bản 20261212100000, thêm units.
create or replace function public.create_branch(p_name text, p_template uuid)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := btrim(p_name);
  v_branch uuid;
  v_root uuid;
  v_group uuid;
  v_item uuid;
  v_items jsonb := '{}'::jsonb; -- id món mẫu -> id món mới (cho Tên nhà cung cấp)
  g record;
  i record;
begin
  if not public.is_owner() then
    raise exception 'Không có quyền' using errcode = '42501';
  end if;
  if coalesce(v_name, '') = '' or length(v_name) > 100 then
    raise exception 'Tên Chi nhánh không hợp lệ' using errcode = '22023';
  end if;
  if not exists (select 1 from public.branch_settings s where s.branch_id = p_template) then
    raise exception 'Không tìm thấy Chi nhánh mẫu' using errcode = 'P0002';
  end if;
  select coalesce(b.catalog_source, b.id) into v_root from public.branches b where b.id = p_template;

  insert into public.branches default values returning id into v_branch;
  insert into public.branch_settings (branch_id, branch_name, sheet)
    select v_branch, v_name, s.sheet from public.branch_settings s where s.branch_id = p_template;

  for g in select * from public.item_groups where branch_id = p_template loop
    insert into public.item_groups (branch_id, source_id, name, name_zh, sort_order, sheet)
      values (v_branch, coalesce(g.source_id, g.id), g.name, g.name_zh, g.sort_order, g.sheet)
      returning id into v_group;
    for i in select * from public.items where group_id = g.id loop
      insert into public.items (
        branch_id, source_id, group_id, name, name_zh, unit, unit_zh, case_size, track_mfg_date, shelf_life,
        shelf_life_from_receipt_days, shelf_life_after_open, record_by_percent, is_hidden,
        shelf_life_unit, shelf_life_after_open_unit, sort_order, sheet, skip_count, track_in_use, storage, units
      ) values (
        v_branch, coalesce(i.source_id, i.id), v_group, i.name, i.name_zh, i.unit, i.unit_zh, i.case_size,
        i.track_mfg_date, i.shelf_life, i.shelf_life_from_receipt_days, i.shelf_life_after_open,
        i.record_by_percent, i.is_hidden, i.shelf_life_unit, i.shelf_life_after_open_unit, i.sort_order,
        i.sheet, i.skip_count, i.track_in_use, i.storage, i.units
      ) returning id into v_item;
      v_items := v_items || jsonb_build_object(i.id::text, v_item);
    end loop;
  end loop;

  insert into public.supplier_aliases (branch_id, alias_key, item_id, created_by)
    select v_branch, a.alias_key, (v_items ->> a.item_id::text)::uuid, (select auth.uid())
    from public.supplier_aliases a
    where a.branch_id = p_template and v_items ? a.item_id::text;

  -- Đặt sau khi chép: trước đó quán mới chưa bị chặn ghi Danh mục.
  update public.branches set catalog_source = v_root where id = v_branch;

  -- Trigger Nhật ký vừa ghi từng dòng chép: thay bằng một dòng "tạo Chi nhánh".
  delete from public.audit_log where branch_id = v_branch;
  insert into public.audit_log (branch_id, actor, table_name, action, new_data)
    values (v_branch, (select auth.uid()), 'branches', 'insert',
            jsonb_build_object('branch_name', v_name, 'template', p_template));
  return v_branch;
end $$;

-- Nhận một dòng kèm Lý do (bản 4 tham số ở 20261128100000 giữ cho app cũ, gọi sang bản này với note null).
-- p_note không có giá trị mặc định: tránh gọi mơ hồ giữa hai bản.
create function public.receive_order_line(p_line_id uuid, p_received numeric, p_damaged numeric, p_mfg date, p_note text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_line public.purchase_order_lines;
  v_placed timestamptz;
  v_day date;
  v_tracks boolean;
  v_good numeric;
  v_short numeric;
  v_receipt uuid;
  v_note text := nullif(btrim(p_note), '');
begin
  select * into v_line from public.purchase_order_lines l where l.id = p_line_id;
  if not found then raise exception 'Không có dòng đơn' using errcode = 'P0002'; end if;
  if not private.is_active_member(v_line.branch_id) then
    raise exception 'Không có quyền' using errcode = '42501';
  end if;
  select o.placed_at into v_placed from public.purchase_orders o where o.id = v_line.order_id;
  if v_placed is null then raise exception 'Đơn chưa đặt' using errcode = '22023'; end if;

  -- Ngày của đơn tăng theo placed_at, nên lọc trước bằng placed_at rồi mới so ngày.
  v_day := private.order_day(v_line.branch_id, v_placed);
  if exists (
    select 1 from public.purchase_order_lines l
    join public.purchase_orders o on o.id = l.order_id
    where l.branch_id = v_line.branch_id and o.placed_at is not null and o.placed_at < v_placed
      and not exists (select 1 from public.purchase_receipts r where r.order_line_id = l.id)
      and private.order_day(o.branch_id, o.placed_at) < v_day
  ) then
    raise exception 'Còn đơn ngày trước chưa nhận: nhận đơn đó trước' using errcode = '22023';
  end if;
  if not private.is_branch_admin(v_line.branch_id) and not exists (
    select 1 from public.purchase_orders o
    where o.branch_id = v_line.branch_id and o.placed_at is not null and o.placed_at > v_placed
      and private.order_day(o.branch_id, o.placed_at) > v_day
  ) then
    raise exception 'Chưa nhận được: đơn này nhận sau khi đã đặt đơn ngày kế tiếp (hoặc nhờ Quản trị)' using errcode = '22023';
  end if;

  select i.track_mfg_date into v_tracks from public.items i where i.id = v_line.item_id;

  if p_received < 0 or p_damaged < 0 or p_received > v_line.qty or p_damaged > p_received then
    raise exception 'Số lượng không hợp lệ' using errcode = '22023';
  end if;
  if p_mfg is not null and p_mfg > (now() at time zone 'Asia/Ho_Chi_Minh')::date then
    raise exception 'Ngày sản xuất không được ở tương lai' using errcode = '22023';
  end if;
  if char_length(v_note) > 200 then
    raise exception 'Lý do tối đa 200 ký tự' using errcode = '22023';
  end if;
  v_good := p_received - p_damaged;
  v_short := v_line.qty - p_received;
  if v_tracks and v_good > 0 and p_mfg is null then
    raise exception 'Cần nhập Ngày sản xuất' using errcode = '22023';
  end if;

  insert into public.purchase_receipts (branch_id, order_line_id, good_qty, short_qty, damaged_qty, note)
    values (v_line.branch_id, v_line.id, v_good, v_short, p_damaged, v_note)
    returning id into v_receipt; -- trùng order_line_id = đã nhận rồi (unique_violation)
  if v_good > 0 then
    insert into public.stock_movements (branch_id, item_id, kind, qty, mfg_date, order_line_id)
      values (v_line.branch_id, v_line.item_id, 'receive', v_good, p_mfg, v_line.id);
  end if;
  if v_short > 0 then
    insert into public.supplier_owed (branch_id, item_id, kind, qty, receipt_id)
      values (v_line.branch_id, v_line.item_id, 'short', v_short, v_receipt);
  end if;
  if p_damaged > 0 then
    insert into public.supplier_owed (branch_id, item_id, kind, qty, receipt_id)
      values (v_line.branch_id, v_line.item_id, 'damaged', p_damaged, v_receipt);
  end if;
end $$;

create or replace function public.receive_order_line(p_line_id uuid, p_received numeric, p_damaged numeric, p_mfg date)
returns void
language sql security invoker set search_path = '' as $$
  select public.receive_order_line(p_line_id, p_received, p_damaged, p_mfg, null::text);
$$;

create or replace function public.receive_order_lines(p_lines jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_line jsonb;
begin
  if jsonb_typeof(p_lines) is distinct from 'array'
     or jsonb_array_length(p_lines) not between 1 and 200 then
    raise exception 'Danh sách nhận không hợp lệ' using errcode = '22023';
  end if;
  for v_line in select value from jsonb_array_elements(p_lines) loop
    perform public.receive_order_line(
      (v_line->>'line_id')::uuid,
      (v_line->>'received')::numeric,
      (v_line->>'damaged')::numeric,
      (v_line->>'mfg')::date,
      v_line->>'note'
    );
  end loop;
end $$;

revoke all on function public.receive_order_line(uuid, numeric, numeric, date, text) from public, anon;
grant execute on function public.receive_order_line(uuid, numeric, numeric, date, text) to authenticated;
