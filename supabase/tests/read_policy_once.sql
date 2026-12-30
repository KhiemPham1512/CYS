begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'locked@example.test'),
  ('00000000-0000-0000-0000-00000000000d', 'none@example.test'),
  ('00000000-0000-0000-0000-0000000000e0', 'owner-locked@example.test'),
  ('00000000-0000-0000-0000-0000000000e2', 'owner@example.test');
insert into public.branches (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1');
insert into public.members (branch_id, user_id, is_locked) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', false),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000c', true),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000e0', true);
insert into private.owners (user_id) values
  ('00000000-0000-0000-0000-0000000000e0'),
  ('00000000-0000-0000-0000-0000000000e2');

do $$
declare
  u uuid;
  v_wrong int;
begin
  for u in select id from auth.users loop
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
    select count(*) into v_wrong from public.branches b
      where private.is_active_member(b.id) is distinct from (b.id in (select private.my_branch_ids()));
    assert v_wrong = 0, 'my_branch_ids lệch is_active_member';
  end loop;

  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
  assert (select array_agg(x) from private.my_branch_ids() x) = array['00000000-0000-0000-0000-0000000000a1'::uuid], 'A chỉ thấy quán A';
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c"}', true);
  assert not exists (select 1 from private.my_branch_ids()), 'tài khoản khóa không thấy quán nào';
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d"}', true);
  assert not exists (select 1 from private.my_branch_ids()), 'người ngoài không thấy quán nào';
  perform set_config('request.jwt.claims', '', true);
  assert not exists (select 1 from private.my_branch_ids()), 'chưa đăng nhập không thấy quán nào';

  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e0"}', true);
  assert not exists (select 1 from private.my_branch_ids()), 'cấp cao bị khóa không thấy quán nào';
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e2"}', true);
  assert (select count(*) from private.my_branch_ids()) = (select count(*) from public.branches), 'cấp cao thấy mọi quán';

  assert not has_function_privilege('anon', 'private.my_branch_ids()', 'execute'), 'anon không gọi được';
  assert not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'stock_movements' and cmd = 'SELECT' and qual ilike '%select%'
  ), 'policy đọc sổ kho có câu select con thì mọi lần ghi sổ bị lỗi infinite recursion';
end $$;

insert into public.item_groups (id, branch_id, name) values
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1', 'Nhóm A');
insert into public.items (id, branch_id, group_id, name, unit) values
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'Món A', 'Hộp');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c"}', true);
do $$ begin
  assert not exists (select 1 from public.members), 'tài khoản khóa không đọc được thành viên';
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
do $$ begin
  assert (select count(*) from public.members) = 3, 'A chỉ đọc thành viên quán A';
end $$;
insert into public.stock_movements (branch_id, item_id, kind, qty, expected_qty, batch_id)
  values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'count', 10, 0, gen_random_uuid());

select 'ALL PASS' as kq;
rollback;
