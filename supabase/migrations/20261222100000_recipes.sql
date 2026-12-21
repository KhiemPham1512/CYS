-- Công thức pha chế dùng chung mọi Chi nhánh (ADR 0004, spec docs/specs/game-pha-che.md §3, §7).
-- Đọc: Người dùng đang hoạt động (không khóa) của bất kỳ Chi nhánh nào, hoặc Quản trị cấp cao; món ẩn chỉ cấp cao thấy.
-- Ghi: chỉ Quản trị cấp cao. Dạng JSON của steps/amount: src/recipes/types.ts (app kiểm lại bằng parse.ts).
-- Vị trí 9 khay topping: branch_settings.topping_layout, Quản trị quán sửa qua RPC set_topping_layout
-- (branch_settings không có policy update; ghi thẳng bị RLS bỏ qua). Nhật ký tự ghi qua trigger audit_branch_settings.

create function private.is_active_user()
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m where m.user_id = (select auth.uid()) and not m.is_locked
  ) or public.is_owner();
$$;
revoke execute on function private.is_active_user() from public, anon;
-- Policy chạy dưới quyền người gọi; hàm chỉ trả lời về chính người gọi.
grant execute on function private.is_active_user() to authenticated;

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (btrim(name) <> '' and char_length(name) <= 100),
  group_name text not null check (btrim(group_name) <> '' and char_length(group_name) <= 100),
  sort integer not null default 0,
  sizes text[] not null check (cardinality(sizes) > 0 and sizes <@ '{M,L}'::text[]),
  sugars integer[] not null check (cardinality(sugars) > 0 and sugars <@ '{100,70,50,30,0}'::integer[]),
  ices text[] not null check (cardinality(ices) > 0 and ices <@ '{nhieu,binhthuong,it,khong}'::text[]),
  addons boolean not null default false,
  steps jsonb not null check (jsonb_typeof(steps) = 'array'),
  notes text[] not null default '{}',
  hidden boolean not null default false,
  updated_at timestamptz not null default now()
);
create index recipes_group_sort_idx on public.recipes (group_name, sort);
create trigger recipes_touch_updated_at before update on public.recipes
  for each row execute function private.touch_updated_at();

create table public.recipe_toppings (
  item text primary key check (item ~ '^[a-z0-9_]{1,40}$'),
  amount jsonb not null check (jsonb_typeof(amount) = 'object'),
  coat boolean not null default false,
  sort integer not null default 0
);

alter table public.recipes enable row level security;
alter table public.recipe_toppings enable row level security;
revoke all on public.recipes, public.recipe_toppings from anon, authenticated;
grant select, insert, update, delete on public.recipes, public.recipe_toppings to authenticated;

create policy "active users read recipes" on public.recipes
  for select to authenticated using (private.is_active_user() and (not hidden or public.is_owner()));
create policy "owner writes recipes" on public.recipes
  for all to authenticated using (public.is_owner()) with check (public.is_owner());
create policy "active users read recipe toppings" on public.recipe_toppings
  for select to authenticated using (private.is_active_user());
create policy "owner writes recipe toppings" on public.recipe_toppings
  for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- null = dùng DEFAULT_TOPPING_LAYOUT của app. Máy chủ chỉ kiểm dạng (9 id khác nhau); app kiểm id thuộc khay topping.
create function private.valid_topping_layout(p text[])
returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(
    array_ndims(p) = 1 and array_length(p, 1) = 9 and array_position(p, null) is null
      and (select count(distinct x) from unnest(p) x) = 9
      and (select bool_and(x ~ '^[a-z0-9_]{1,40}$') from unnest(p) x),
    false)
$$;

alter table public.branch_settings
  add column topping_layout text[]
  constraint branch_settings_topping_layout_valid check (topping_layout is null or private.valid_topping_layout(topping_layout));

create function public.set_topping_layout(p_branch uuid, p_layout text[])
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_branch_admin(p_branch) then
    raise exception 'Không có quyền' using errcode = '42501';
  end if;
  if p_layout is not null and not private.valid_topping_layout(p_layout) then
    raise exception 'Vị trí khay không hợp lệ' using errcode = '22023';
  end if;
  update public.branch_settings set topping_layout = p_layout where branch_id = p_branch;
  if not found then
    raise exception 'Không tìm thấy Chi nhánh' using errcode = 'P0002';
  end if;
end $$;
revoke execute on function public.set_topping_layout(uuid, text[]) from public, anon;
grant execute on function public.set_topping_layout(uuid, text[]) to authenticated;
