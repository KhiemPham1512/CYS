-- Bảo quản của món (GLOSSARY "Bảo quản"): lượng dùng, ghi chú và hạn theo Đã khui/Chưa khui × Thường/Tủ mát/Tủ đông.
-- Dạng {usage?, note?, open?: {room?, cool?, frozen?}, sealed?: {...}}, mọi giá trị là chữ tự do (vd. "06 ngày kể từ
-- ngày sản xuất"). Chỉ để xem; hạn tính toán vẫn là shelf_life*. Quyền sửa theo RLS "admins edit items" (S8).
alter table public.items add column storage jsonb not null default '{}'::jsonb;
alter table public.items add constraint items_storage_shape
  check (jsonb_typeof(storage) = 'object' and octet_length(storage::text) <= 4000);

-- Chép storage sang quán theo (bản trước: 20261128130000_catalog_source.sql).
create or replace function private.sync_item()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.items (
    branch_id, source_id, group_id, name, name_zh, unit, unit_zh, case_size, track_mfg_date, shelf_life,
    shelf_life_from_receipt_days, shelf_life_after_open, record_by_percent, is_hidden,
    shelf_life_unit, shelf_life_after_open_unit, sort_order, sheet, skip_count, track_in_use, storage
  )
    select b.id, new.id, g.id, new.name, new.name_zh, new.unit, new.unit_zh, new.case_size, new.track_mfg_date,
      new.shelf_life, new.shelf_life_from_receipt_days, new.shelf_life_after_open, new.record_by_percent,
      new.is_hidden, new.shelf_life_unit, new.shelf_life_after_open_unit, new.sort_order, new.sheet, new.skip_count,
      new.track_in_use, new.storage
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
    storage = excluded.storage;
  return null;
end $$;

-- Tạo Chi nhánh: như bản 20261128130000, thêm storage.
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
        shelf_life_unit, shelf_life_after_open_unit, sort_order, sheet, skip_count, track_in_use, storage
      ) values (
        v_branch, coalesce(i.source_id, i.id), v_group, i.name, i.name_zh, i.unit, i.unit_zh, i.case_size,
        i.track_mfg_date, i.shelf_life, i.shelf_life_from_receipt_days, i.shelf_life_after_open,
        i.record_by_percent, i.is_hidden, i.shelf_life_unit, i.shelf_life_after_open_unit, i.sort_order,
        i.sheet, i.skip_count, i.track_in_use, i.storage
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
