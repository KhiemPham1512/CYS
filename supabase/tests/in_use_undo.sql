-- Hủy Ghi dùng thì hoàn lại Đang dùng (migration 20261217100000). Chạy cả file; rollback ở cuối. Lỗi = assert sai. Dữ liệu giả.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'a@example.test'),
  ('00000000-0000-0000-0000-0000000000e2', 'b@example.test');
insert into public.branches (id) values
  ('00000000-0000-0000-0000-0000000000ea'),
  ('00000000-0000-0000-0000-0000000000eb');
insert into public.members (branch_id, user_id) values
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000e1'),
  ('00000000-0000-0000-0000-0000000000eb', '00000000-0000-0000-0000-0000000000e2');
insert into public.item_groups (id, branch_id, name) values
  ('00000000-0000-0000-0000-0000000000ec', '00000000-0000-0000-0000-0000000000ea', 'Nhóm A'),
  ('00000000-0000-0000-0000-0000000000ed', '00000000-0000-0000-0000-0000000000eb', 'Nhóm B');
insert into public.items (id, branch_id, group_id, name, unit) values
  ('00000000-0000-0000-0000-0000000000ee', '00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ec', 'Món A', 'Chai'),
  ('00000000-0000-0000-0000-0000000000ef', '00000000-0000-0000-0000-0000000000eb', '00000000-0000-0000-0000-0000000000ed', 'Món B', 'Chai');
-- Chai cũ đang dùng từ 10 ngày trước.
insert into public.in_use (id, branch_id, item_id, opened_on, created_by) values
  ('00000000-0000-0000-0000-0000000000f0', '00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ee',
   (now() at time zone 'Asia/Ho_Chi_Minh')::date - 10, '00000000-0000-0000-0000-0000000000e1');
-- Lần Ghi dùng mới nhất của Món A.
create function pg_temp.last_use() returns uuid language sql as $$
  select id from public.stock_movements
  where branch_id = '00000000-0000-0000-0000-0000000000ea' and kind = 'use' order by seq desc limit 1 $$;
grant execute on function pg_temp.last_use() to authenticated;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e1"}', true);

-- Bấm −: Ghi dùng + Đang dùng mới gắn lần dùng; chai cũ Hết 'replaced'.
insert into public.stock_movements (branch_id, item_id, kind, qty) values
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ee', 'use', 1);
insert into public.in_use (branch_id, item_id, use_id) values
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ee', pg_temp.last_use());
do $$ begin
  assert (select count(*) from public.in_use where ended_at is null
    and opened_on = (now() at time zone 'Asia/Ho_Chi_Minh')::date) = 1, 'có dòng khui hôm nay';
  assert (select ended_reason from public.in_use where id = '00000000-0000-0000-0000-0000000000f0') = 'replaced', 'chai cũ bị thay';
end $$;

-- Ca xấu: use_id không phải Ghi dùng của món này → bị chặn; replaced_id không sửa được.
do $$ begin
  begin
    insert into public.in_use (branch_id, item_id, use_id) values
      ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ee', gen_random_uuid());
    assert false, 'use_id không có thật phải bị chặn';
  exception when invalid_parameter_value then null;
  end;
end $$;
do $$ begin
  begin
    update public.in_use set replaced_id = null where branch_id = '00000000-0000-0000-0000-0000000000ea';
    assert false, 'không được sửa replaced_id';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Sửa số (hủy + ghi mới cùng lệnh): Đang dùng giữ nguyên, chuyển sang lần dùng mới.
insert into public.stock_movements (branch_id, item_id, kind, qty, voids_id) values
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ee', 'void', 0, pg_temp.last_use()),
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ee', 'use', 0.5, null);
do $$ begin
  assert (select use_id from public.in_use where ended_at is null) = pg_temp.last_use(), 'chuyển sang lần dùng mới';
  assert (select ended_at from public.in_use where id = '00000000-0000-0000-0000-0000000000f0') is not null, 'chai cũ vẫn Hết';
end $$;

-- Bấm + (hủy hẳn): dòng khui hôm nay biến mất, chai cũ mở lại đúng ngày khui cũ.
insert into public.stock_movements (branch_id, item_id, kind, qty, voids_id) values
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ee', 'void', 0, pg_temp.last_use());
do $$ begin
  assert (select count(*) from public.in_use where ended_at is null) = 1, 'chỉ một dòng mở';
  assert (select id from public.in_use where ended_at is null) = '00000000-0000-0000-0000-0000000000f0', 'chai cũ mở lại';
  assert (select count(*) from public.in_use where branch_id = '00000000-0000-0000-0000-0000000000ea') = 1, 'dòng khui nhầm đã xóa';
end $$;

-- Chai cũ đã bấm Hết tay: hủy lần dùng sau đó chỉ xóa dòng khui nhầm, không mở lại chai cũ.
update public.in_use set ended_at = now() where id = '00000000-0000-0000-0000-0000000000f0';
insert into public.stock_movements (branch_id, item_id, kind, qty) values
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ee', 'use', 1);
insert into public.in_use (branch_id, item_id, use_id) values
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ee', pg_temp.last_use());
select set_config('test.use_a', pg_temp.last_use()::text, true);
insert into public.stock_movements (branch_id, item_id, kind, qty, voids_id) values
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ee', 'void', 0, pg_temp.last_use());
do $$ begin
  assert (select count(*) from public.in_use where ended_at is null) = 0, 'không mở lại chai đã bấm Hết tay';
end $$;

-- Hủy nhiều lần dùng cùng lệnh (Hoàn tác loạt của Quản trị): − − rồi hủy cả hai → chai cũ mở lại, không còn dòng khui nhầm.
reset role; -- dựng lại: chai cũ đang mở
update public.in_use set ended_at = null where id = '00000000-0000-0000-0000-0000000000f0';
set local role authenticated;
insert into public.stock_movements (branch_id, item_id, kind, qty) values
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ee', 'use', 1);
insert into public.in_use (branch_id, item_id, use_id) values
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ee', pg_temp.last_use());
select set_config('test.u1', pg_temp.last_use()::text, true);
insert into public.stock_movements (branch_id, item_id, kind, qty) values
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ee', 'use', 1);
insert into public.in_use (branch_id, item_id, use_id) values
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ee', pg_temp.last_use());
-- Lần dùng cũ đứng trước trong lệnh: kết quả không được phụ thuộc thứ tự.
insert into public.stock_movements (branch_id, item_id, kind, qty, voids_id) values
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ee', 'void', 0, current_setting('test.u1')::uuid),
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ee', 'void', 0, pg_temp.last_use());
do $$ begin
  assert (select count(*) from public.in_use where ended_at is null) = 1, 'chỉ một dòng mở';
  assert (select id from public.in_use where ended_at is null) = '00000000-0000-0000-0000-0000000000f0', 'chai cũ mở lại sau hủy loạt';
end $$;

-- Hủy lần dùng không có Đang dùng (món không theo dõi): không đụng gì.
insert into public.stock_movements (branch_id, item_id, kind, qty) values
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ee', 'use', 1);
insert into public.stock_movements (branch_id, item_id, kind, qty, voids_id) values
  ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ee', 'void', 0, pg_temp.last_use());
do $$ begin
  assert (select id from public.in_use where ended_at is null) = '00000000-0000-0000-0000-0000000000f0', 'chai cũ vẫn mở';
end $$;

-- Ca xấu: người quán khác gắn Đang dùng quán mình vào lần dùng của quán A → bị chặn.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e2"}', true);
do $$ begin
  begin
    insert into public.in_use (branch_id, item_id, use_id) values
      ('00000000-0000-0000-0000-0000000000eb', '00000000-0000-0000-0000-0000000000ef', current_setting('test.use_a')::uuid);
    assert false, 'use_id quán khác phải bị chặn';
  exception when invalid_parameter_value then null;
  end;
end $$;

-- anon không ghi được.
reset role;
set local role anon;
do $$ begin
  begin
    insert into public.in_use (branch_id, item_id) values
      ('00000000-0000-0000-0000-0000000000ea', '00000000-0000-0000-0000-0000000000ee');
    assert false, 'anon phải bị chặn';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
select 'ALL PASS' as result;
rollback;
