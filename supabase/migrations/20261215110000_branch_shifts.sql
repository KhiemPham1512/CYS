-- Giờ 3 ca của Chi nhánh (giờ Việt Nam): dùng cho thông báo theo ca (Hạn dùng đầu Ca 1, nhãn ca, chỉ báo trong giờ ca).
-- Dạng phẳng [bắt đầu 1, kết thúc 1, bắt đầu 2, kết thúc 2, bắt đầu 3, kết thúc 3]; quán mới nhận mặc định 8–12/12–17/17–23.
-- Không qua nửa đêm; 24:00 là hết ngày.
create function private.valid_shifts(p time[])
returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(
    array_ndims(p) = 1 and array_lower(p, 1) = 1 and array_length(p, 1) = 6
      and array_position(p, null) is null
      and p[1] < p[2] and p[2] <= p[3] and p[3] < p[4] and p[4] <= p[5] and p[5] < p[6],
    false)
$$;

alter table public.branch_settings
  add column shifts time[] not null default '{08:00,12:00,12:00,17:00,17:00,23:00}'
  constraint branch_settings_shifts_valid check (private.valid_shifts(shifts));

-- Như bản 20261128140000, thêm p_shifts (null = giữ nguyên). Có mặc định nên app cũ gọi 5 tham số vẫn chạy.
drop function public.update_branch(uuid, text, text, text, text);
create function public.update_branch(
  p_branch uuid, p_name text, p_title text, p_order_zh text, p_stock_zh text, p_shifts time[] default null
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
  for k, v in select * from (values ('title', p_title), ('order_zh', p_order_zh), ('stock_zh', p_stock_zh)) t loop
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
revoke execute on function public.update_branch(uuid, text, text, text, text, time[]) from public, anon;
grant execute on function public.update_branch(uuid, text, text, text, text, time[]) to authenticated;
