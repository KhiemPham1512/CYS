-- Kiểm set_owner (migration 20261209120000): chỉ Quản trị cấp cao nâng/bỏ cấp cao, không tự bỏ mình,
-- không nâng tài khoản bị khóa, có ghi Nhật ký. Chạy cả file; rollback ở cuối. Dữ liệu giả hoàn toàn.
-- Ca hai cấp cao bỏ nhau cùng lúc (20261209121000, advisory lock) cần hai phiên song song nên không phủ ở đây.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000005f0', 'owner@example.test'),
  ('00000000-0000-0000-0000-0000000005f1', 'admin-a@example.test'),
  ('00000000-0000-0000-0000-0000000005f2', 'staff-a@example.test'),
  ('00000000-0000-0000-0000-0000000005f3', 'locked-a@example.test'),
  ('00000000-0000-0000-0000-0000000005f4', 'nomember@example.test');
insert into public.branches (id) values ('00000000-0000-0000-0000-0000000005fa');
insert into public.branch_settings (branch_id, branch_name) values
  ('00000000-0000-0000-0000-0000000005fa', 'Quán thử');
insert into public.members (branch_id, user_id, is_admin, is_locked) values
  ('00000000-0000-0000-0000-0000000005fa', '00000000-0000-0000-0000-0000000005f0', false, false),
  ('00000000-0000-0000-0000-0000000005fa', '00000000-0000-0000-0000-0000000005f1', true, false),
  ('00000000-0000-0000-0000-0000000005fa', '00000000-0000-0000-0000-0000000005f2', false, false),
  ('00000000-0000-0000-0000-0000000005fa', '00000000-0000-0000-0000-0000000005f3', false, true);
insert into private.owners (user_id) values ('00000000-0000-0000-0000-0000000005f0');

set local role authenticated;

-- Quản trị quán và Nhân viên không tự nâng mình hay người khác.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005f1"}', true);
do $$ begin
  begin
    perform public.set_owner('00000000-0000-0000-0000-0000000005f1', true);
    assert false, 'Quản trị quán không được tự nâng lên cấp cao';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005f2"}', true);
do $$ begin
  begin
    perform public.set_owner('00000000-0000-0000-0000-0000000005f2', true);
    assert false, 'Nhân viên không được tự nâng lên cấp cao';
  exception when insufficient_privilege then null; end;
end $$;

-- Cấp cao: không tự bỏ mình, không nâng tài khoản khóa, không nâng người không thuộc quán nào.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005f0"}', true);
do $$ begin
  begin
    perform public.set_owner('00000000-0000-0000-0000-0000000005f0', false);
    assert false, 'không được tự bỏ cấp cao';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.set_owner('00000000-0000-0000-0000-0000000005f3', true);
    assert false, 'không được nâng tài khoản bị khóa';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.set_owner('00000000-0000-0000-0000-0000000005f1', null);
    assert false, 'p_owner null phải bị từ chối, không được coi là bỏ';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.set_owner('00000000-0000-0000-0000-0000000005f4', true);
    assert false, 'không có dòng members thì báo không tìm thấy';
  exception when no_data_found then null; end;

  -- Nâng rồi bỏ: mỗi lần một dòng Nhật ký; gọi lại lần nữa không ghi thêm.
  perform public.set_owner('00000000-0000-0000-0000-0000000005f1', true);
  perform public.set_owner('00000000-0000-0000-0000-0000000005f1', true);
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005f1"}', true);
do $$ begin
  assert public.is_owner(), 'sau khi nâng, người này là cấp cao';
end $$;

-- Cấp cao mới bỏ được cấp cao cũ (không phải chính mình).
do $$ begin
  perform public.set_owner('00000000-0000-0000-0000-0000000005f0', false);
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000005f0"}', true);
do $$ begin
  assert not public.is_owner(), 'đã bỏ cấp cao';
  begin
    perform public.set_owner('00000000-0000-0000-0000-0000000005f2', true);
    assert false, 'người đã bị bỏ cấp cao không còn quyền nâng';
  exception when insufficient_privilege then null; end;
end $$;

reset role;
do $$ begin
  assert (select count(*) from public.audit_log
          where branch_id = '00000000-0000-0000-0000-0000000005fa' and table_name = 'owners') = 2,
    'đúng 2 dòng Nhật ký (nâng 1 lần, bỏ 1 lần)';
  assert exists (select 1 from public.audit_log
                 where branch_id = '00000000-0000-0000-0000-0000000005fa' and table_name = 'owners'
                   and action = 'insert' and new_data->>'email' = 'admin-a@example.test'),
    'Nhật ký nâng ghi email người được nâng';
end $$;

select 'TAT CA DAT' as ket_qua;
rollback;
