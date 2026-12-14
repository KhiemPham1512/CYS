-- Quản trị cấp cao bị khóa mất quyền cấp cao ngay, dù JWT cũ còn hạn (migration 20261218100000).
-- Chạy cả file; rollback ở cuối. Lỗi = assert sai. Dữ liệu giả hoàn toàn.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000e0', 'owner-locked@example.test'),
  ('00000000-0000-0000-0000-0000000000e1', 'owner-free@example.test'),
  ('00000000-0000-0000-0000-0000000000e2', 'owner-nomember@example.test');
insert into public.branches (id) values ('00000000-0000-0000-0000-0000000000ea');
insert into public.members (branch_id, user_id, is_admin, is_locked) values
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000e0', false, true),
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000e1', false, false);
insert into private.owners (user_id) values
  ('00000000-0000-0000-0000-0000000000e0'),
  ('00000000-0000-0000-0000-0000000000e1'),
  ('00000000-0000-0000-0000-0000000000e2');

set local role authenticated;

-- Cấp cao bị khóa: không còn là cấp cao, không gọi được RPC cấp cao.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e0"}', true);
do $$ begin
  assert not public.is_owner(), 'cấp cao bị khóa không còn is_owner';
  begin
    perform public.set_owner('00000000-0000-0000-0000-0000000000e1', false);
    assert false, 'cấp cao bị khóa không được bỏ cấp cao khác';
  exception when insufficient_privilege then null; end;
end $$;

-- Cấp cao không bị khóa và cấp cao không có dòng members: vẫn là cấp cao.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e1"}', true);
do $$ begin assert public.is_owner(), 'cấp cao không khóa vẫn is_owner'; end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e2"}', true);
do $$ begin assert public.is_owner(), 'cấp cao không có members vẫn is_owner'; end $$;

-- Người không phải cấp cao.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ef"}', true);
do $$ begin assert not public.is_owner(), 'người lạ không phải cấp cao'; end $$;

select 'ALL PASS' as result;
rollback;
