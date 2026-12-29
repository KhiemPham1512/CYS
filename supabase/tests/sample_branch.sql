begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'xem@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'capcao@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'nguoimau@example.test'),
  ('00000000-0000-0000-0000-00000000000d', 'nhanvien@example.test'),
  ('00000000-0000-0000-0000-00000000000e', 'khoa@example.test');
insert into public.branches (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1');
insert into public.branch_settings (branch_id, branch_name, is_sample) values
  ('00000000-0000-0000-0000-0000000000a1', 'Chi nhánh thử A', false),
  ('00000000-0000-0000-0000-0000000000b1', 'Chi nhánh thử M', true);
insert into public.members (branch_id, user_id, is_admin, is_locked) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', true, false),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000b', true, false),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000c', true, false),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000d', false, false),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000e', true, true);
insert into private.owners (user_id, sees_sample) values
  ('00000000-0000-0000-0000-00000000000a', true),
  ('00000000-0000-0000-0000-00000000000b', default),
  ('00000000-0000-0000-0000-00000000000e', true);

set local role authenticated;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
do $$ begin
  assert (select count(*) from public.branch_settings where branch_name like 'Chi nhánh thử %') = 2,
    'cấp cao được bật thì thấy cả quán mẫu';
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', true);
do $$ begin
  assert (select array_agg(branch_name) from public.branch_settings where branch_name like 'Chi nhánh thử %')
    = array['Chi nhánh thử A'], 'cấp cao khác không thấy quán mẫu';
  begin
    update public.branch_settings set is_sample = false where branch_name = 'Chi nhánh thử M';
  exception when insufficient_privilege then null;
  end;
  begin
    update private.owners set sees_sample = true where user_id = '00000000-0000-0000-0000-00000000000b';
    assert false, 'cấp cao không tự bật được quyền thấy quán mẫu';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c"}', true);
do $$ begin
  assert (select array_agg(branch_name) from public.branch_settings) = array['Chi nhánh thử M'],
    'người của quán mẫu vẫn đọc được quán mình và chỉ quán mình';
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d"}', true);
do $$ begin
  assert (select array_agg(branch_name) from public.branch_settings) = array['Chi nhánh thử A'],
    'nhân viên chỉ thấy quán mình';
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e"}', true);
do $$ begin
  assert (select count(*) from public.branch_settings) = 0, 'cấp cao bị khóa không thấy quán nào';
end $$;

set local role anon;
do $$ begin
  assert (select count(*) from public.branch_settings) = 0, 'khách không thấy quán nào';
end $$;

reset role;
do $$ begin
  assert (select is_sample from public.branch_settings where branch_name = 'Chi nhánh thử M'),
    'cờ quán mẫu không bị cấp cao khác gỡ';
end $$;

rollback;
