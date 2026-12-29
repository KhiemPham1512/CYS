alter table public.branch_settings add column is_sample boolean not null default false;
alter table private.owners add column sees_sample boolean not null default false;

create function private.sees_branch(p_branch uuid, p_sample boolean)
returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_active_member(p_branch) and (
    not p_sample
    or exists (select 1 from public.members m
               where m.branch_id = p_branch and m.user_id = (select auth.uid()))
    or exists (select 1 from private.owners o
               where o.user_id = (select auth.uid()) and o.sees_sample)
  );
$$;

revoke all on function private.sees_branch(uuid, boolean) from public, anon;
grant execute on function private.sees_branch(uuid, boolean) to authenticated;

drop policy "active members read settings" on public.branch_settings;
create policy "active members read settings" on public.branch_settings
  for select to authenticated using (private.sees_branch(branch_id, is_sample));
