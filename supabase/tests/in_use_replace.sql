-- Kiểm luật "khui mới thì dòng Đang dùng cũ tự Hết" (migration 20261208110000). Chạy cả file; rollback ở cuối.
-- Lỗi = assert sai. Dữ liệu giả.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'locked@example.test'),
  ('00000000-0000-0000-0000-00000000000e', 'e@example.test');
insert into public.branches (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1');
insert into public.members (branch_id, user_id, is_locked) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', false),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000c', true),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000e', false);
insert into public.item_groups (id, branch_id, name) values
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1', 'Nhóm A'),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000b1', 'Nhóm B');
insert into public.items (id, branch_id, group_id, name, unit) values
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'Món A', 'Chai'),
  ('00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'Món A2', 'Hộp'),
  ('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b2', 'Món B', 'Chai');
-- Chi nhánh B đang dùng một chai; không được bị chạm.
insert into public.in_use (branch_id, item_id, created_by) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-00000000000e');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);

insert into public.in_use (branch_id, item_id)
  values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3');
insert into public.in_use (branch_id, item_id)
  values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a4');
insert into public.in_use (branch_id, item_id)
  values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3');

do $$ begin
  assert (select count(*) from public.in_use
          where item_id = '00000000-0000-0000-0000-0000000000a3' and ended_at is null) = 1, 'khui lần 2: còn 1 dòng mở';
  assert (select count(*) from public.in_use
          where item_id = '00000000-0000-0000-0000-0000000000a3' and ended_reason = 'replaced' and ended_at is not null) = 1,
         'dòng cũ Hết với lý do replaced';
  assert (select ended_reason from public.in_use
          where item_id = '00000000-0000-0000-0000-0000000000a3' and ended_at is null) = 'manual', 'dòng mới mặc định manual';
  assert (select count(*) from public.in_use
          where item_id = '00000000-0000-0000-0000-0000000000a4' and ended_at is null) = 1, 'món khác không bị chạm';

  -- Một lệnh thêm 2 dòng cùng món: dòng sau thắng, không lỗi trùng.
  insert into public.in_use (branch_id, item_id)
    values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a4'),
           ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a4');
  assert (select count(*) from public.in_use
          where item_id = '00000000-0000-0000-0000-0000000000a4' and ended_at is null) = 1, 'một lệnh 2 dòng: còn 1 dòng mở';

  -- Người dùng chỉ đặt được ended_at; lý do giữ manual, không tự ghi replaced.
  begin
    update public.in_use set ended_reason = 'replaced' where ended_at is null;
    assert false, 'không sửa ended_reason';
  exception when insufficient_privilege then null;
  end;
  update public.in_use set ended_at = now()
    where item_id = '00000000-0000-0000-0000-0000000000a4' and ended_at is null;
  assert (select count(*) from public.in_use
          where item_id = '00000000-0000-0000-0000-0000000000a4' and ended_reason = 'manual' and ended_at is not null) = 1,
         'bấm Hết giữ manual';
end $$;

-- Tài khoản bị khóa: không khui được, nên không làm Hết dòng đang mở.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c"}', true);
do $$ begin
  begin
    insert into public.in_use (branch_id, item_id)
      values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3');
    assert false, 'tài khoản khóa không khui được';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Chi nhánh B: không khui hộ Chi nhánh A; dòng của B vẫn mở.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e"}', true);
do $$ begin
  begin
    insert into public.in_use (branch_id, item_id)
      values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3');
    assert false, 'Chi nhánh B không khui món A';
  exception when insufficient_privilege then null;
  end;
  assert (select count(*) from public.in_use where ended_at is null) = 1, 'dòng của Chi nhánh B vẫn mở';
end $$;

reset role;
do $$ begin
  assert (select count(*) from public.in_use
          where item_id = '00000000-0000-0000-0000-0000000000a3' and ended_at is null) = 1,
         'lệnh bị chặn không làm Hết dòng của A';
  assert (select count(*) from public.in_use
          where item_id = '00000000-0000-0000-0000-0000000000b3' and ended_at is null) = 1, 'Chi nhánh A khui không chạm B';
end $$;

rollback;
