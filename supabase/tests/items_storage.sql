-- Kiểm migration 20261212100000_items_storage (Bảo quản của món). Chạy cả file; rollback ở cuối. Lỗi = assert sai. Dữ liệu giả.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f0', 'owner@example.test'),
  ('00000000-0000-0000-0000-0000000000f1', 'admin-a@example.test'),
  ('00000000-0000-0000-0000-0000000000f2', 'staff-a@example.test'),
  ('00000000-0000-0000-0000-0000000000f3', 'admin-b@example.test');
insert into public.branches (id) values
  ('00000000-0000-0000-0000-0000000000fa'),
  ('00000000-0000-0000-0000-0000000000fb');
insert into public.branch_settings (branch_id, branch_name) values
  ('00000000-0000-0000-0000-0000000000fa', 'Quán A'),
  ('00000000-0000-0000-0000-0000000000fb', 'Quán B');
insert into public.members (branch_id, user_id, is_admin) values
  ('00000000-0000-0000-0000-0000000000fa', '00000000-0000-0000-0000-0000000000f1', true),
  ('00000000-0000-0000-0000-0000000000fa', '00000000-0000-0000-0000-0000000000f2', false),
  ('00000000-0000-0000-0000-0000000000fb', '00000000-0000-0000-0000-0000000000f3', true);
insert into private.owners (user_id) values ('00000000-0000-0000-0000-0000000000f0');
insert into public.item_groups (id, branch_id, name) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000fa', 'Nhóm 1'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000fb', 'Nhóm 1');
insert into public.items (id, branch_id, group_id, name, unit) values
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000fa', '00000000-0000-0000-0000-0000000000a1', 'Món 1', 'Hộp'),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000fb', '00000000-0000-0000-0000-0000000000b1', 'Món 1', 'Hộp');
select private.link_catalog('00000000-0000-0000-0000-0000000000fb', '00000000-0000-0000-0000-0000000000fa');

do $$ begin
  assert (select storage = '{}'::jsonb from public.items where id = '00000000-0000-0000-0000-0000000000a2'), 'mặc định rỗng';
end $$;

set local role authenticated;

-- Quản trị quán A sửa được; dữ liệu sai dạng hoặc quá lớn bị chặn.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f1"}', true);
update public.items set storage = '{"usage":"2 vá 120gr","open":{"cool":"01 ngày"},"sealed":{"cool":"15 ngày"}}'
  where id = '00000000-0000-0000-0000-0000000000a2';
do $$ begin
  begin
    update public.items set storage = '"chuỗi"' where id = '00000000-0000-0000-0000-0000000000a2';
    assert false, 'storage không phải object phải bị chặn';
  exception when check_violation then null;
  end;
  begin
    update public.items set storage = jsonb_build_object('note', repeat('x', 4000)) where id = '00000000-0000-0000-0000-0000000000a2';
    assert false, 'storage quá 4000 byte phải bị chặn';
  exception when check_violation then null;
  end;
  begin
    update public.items set storage = null where id = '00000000-0000-0000-0000-0000000000a2';
    assert false, 'storage null phải bị chặn';
  exception when not_null_violation then null;
  end;
end $$;

-- Nhân viên quán A đọc được nhưng không sửa được (RLS: cập nhật 0 dòng).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f2"}', true);
update public.items set storage = '{"note":"nhân viên sửa"}' where id = '00000000-0000-0000-0000-0000000000a2';
do $$ begin
  assert (select storage ->> 'usage' from public.items where id = '00000000-0000-0000-0000-0000000000a2') = '2 vá 120gr',
    'Nhân viên đọc được, không sửa được';
end $$;

-- Quán B (theo A) nhận bản của A, Quản trị B không sửa thẳng được.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f3"}', true);
do $$ begin
  assert (select storage -> 'open' ->> 'cool' from public.items where id = '00000000-0000-0000-0000-0000000000b2') = '01 ngày',
    'quán theo nhận Bảo quản của gốc';
  begin
    update public.items set storage = '{}' where id = '00000000-0000-0000-0000-0000000000b2';
    assert false, 'quán theo không sửa được Bảo quản';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Quán mới tạo từ mẫu chép kèm Bảo quản.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f0"}', true);
do $$
declare v_new uuid;
begin
  v_new := public.create_branch('Quán C', '00000000-0000-0000-0000-0000000000fa');
  assert (select storage ->> 'usage' from public.items where branch_id = v_new) = '2 vá 120gr', 'quán mới chép Bảo quản';
end $$;

select 'ALL PASS' as result;
rollback;
