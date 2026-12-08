-- Kiểm migration 20261208140000_s8_security. Chạy cả file; rollback ở cuối. Lỗi = assert sai. Dữ liệu giả.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test'),
  ('00000000-0000-0000-0000-00000000000d', 'new@example.test');
insert into public.branches (id) values ('00000000-0000-0000-0000-0000000000a1');
insert into public.members (branch_id, user_id, is_admin, is_locked) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', true, false),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000b', false, false);
insert into public.item_groups (id, branch_id, name) values
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1', 'Nhóm A');
insert into public.items (id, branch_id, group_id, name, unit) values
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'Món A', 'Chai');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);

do $$ begin
  -- Ca thường vẫn ghi được.
  insert into public.stock_movements (branch_id, item_id, kind, qty, expected_qty, note)
    values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'count', 12.5, 10, 'ghi chú');

  begin
    insert into public.stock_movements (branch_id, item_id, kind, qty)
      values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'count', 'NaN');
    assert false, 'qty NaN phải bị chặn';
  exception when check_violation then null;
  end;
  begin
    insert into public.stock_movements (branch_id, item_id, kind, qty)
      values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'count', 'Infinity');
    assert false, 'qty Infinity phải bị chặn';
  exception when check_violation then null;
  end;
  begin
    insert into public.stock_movements (branch_id, item_id, kind, qty, expected_qty)
      values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'count', 1, 'NaN');
    assert false, 'expected_qty NaN phải bị chặn';
  exception when check_violation then null;
  end;
  begin
    insert into public.stock_movements (branch_id, item_id, kind, qty, note)
      values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'count', 1, repeat('x', 501));
    assert false, 'note quá 500 ký tự phải bị chặn';
  exception when check_violation then null;
  end;
  begin
    update public.items set name = repeat('x', 201) where id = '00000000-0000-0000-0000-0000000000a3';
    assert false, 'tên món quá 200 ký tự phải bị chặn';
  exception when check_violation then null;
  end;
end $$;

-- Người dùng tự đặt cys.actor không giả được người làm: auth.uid() luôn thắng.
select set_config('cys.actor', '00000000-0000-0000-0000-00000000000b', true);
update public.items set case_size = 6 where id = '00000000-0000-0000-0000-0000000000a3';
select set_config('cys.actor', '', true);
-- Client không gọi được RPC của admin-users (chỉ service_role).
do $$ begin
  begin
    perform public.admin_member_write('00000000-0000-0000-0000-00000000000a', 'update', '00000000-0000-0000-0000-0000000000a1',
      '00000000-0000-0000-0000-00000000000b', true, null);
    assert false, 'authenticated không gọi được admin_member_write';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
-- admin_member_write như Edge Function gọi bằng service_role: không có JWT người dùng (auth.uid() rỗng).
select set_config('request.jwt.claims', '', true);
do $$ begin
  assert auth.uid() is null, 'không còn JWT người dùng';
  assert (select actor from public.audit_log where table_name = 'items' and new_data ->> 'case_size' = '6'
          order by id desc limit 1) = '00000000-0000-0000-0000-00000000000a', 'cys.actor tự đặt không thay được auth.uid()';
  perform public.admin_member_write('00000000-0000-0000-0000-00000000000a', 'update', '00000000-0000-0000-0000-0000000000a1',
    '00000000-0000-0000-0000-00000000000b', null, true);
  assert (select is_locked and not is_admin from public.members where user_id = '00000000-0000-0000-0000-00000000000b'), 'khóa được, is_admin giữ nguyên';
  assert (select actor from public.audit_log where table_name = 'members' and action = 'update'
          and new_data ->> 'user_id' = '00000000-0000-0000-0000-00000000000b' order by id desc limit 1)
         = '00000000-0000-0000-0000-00000000000a', 'Nhật ký khóa có người làm';
  perform public.admin_member_write('00000000-0000-0000-0000-00000000000a', 'create', '00000000-0000-0000-0000-0000000000a1',
    '00000000-0000-0000-0000-00000000000d', false, null);
  assert (select actor from public.audit_log where table_name = 'members' and action = 'insert'
          and new_data ->> 'user_id' = '00000000-0000-0000-0000-00000000000d') = '00000000-0000-0000-0000-00000000000a', 'Nhật ký thêm thành viên có người làm';
  perform public.admin_member_write('00000000-0000-0000-0000-00000000000a', 'password', '00000000-0000-0000-0000-0000000000a1',
    '00000000-0000-0000-0000-00000000000b');
  assert (select count(*) from public.audit_log where table_name = 'password_reset' and actor = '00000000-0000-0000-0000-00000000000a'
          and new_data ->> 'user_id' = '00000000-0000-0000-0000-00000000000b') = 1, 'Nhật ký đặt lại mật khẩu';
  begin
    perform public.admin_member_write('00000000-0000-0000-0000-00000000000a', 'update', '00000000-0000-0000-0000-0000000000a1',
      gen_random_uuid(), true, null);
    assert false, 'người không thuộc Chi nhánh phải báo lỗi';
  exception when sqlstate 'P0002' then null;
  end;
  begin
    perform public.admin_member_write(null, 'update', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000b');
    assert false, 'thiếu người làm phải bị chặn';
  exception when sqlstate '22023' then null;
  end;
end $$;

do $$ begin
  assert not has_table_privilege('authenticated', 'public.stock_movements', 'truncate'), 'authenticated không truncate';
  assert not has_table_privilege('anon', 'public.items', 'truncate'), 'anon không truncate';
  assert not has_function_privilege('anon', 'public.undo_receipts(uuid[])', 'execute'), 'anon không gọi undo_receipts';
  assert has_function_privilege('authenticated', 'public.undo_receipts(uuid[])', 'execute'), 'authenticated vẫn gọi undo_receipts';
end $$;

rollback;
