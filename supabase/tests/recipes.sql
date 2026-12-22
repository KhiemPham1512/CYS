-- Kiểm Công thức + vị trí khay topping (migration 20261222100000). Chạy cả file; rollback ở cuối. Lỗi = assert sai. Dữ liệu giả.
-- c0 cấp cao · c1 Quản trị quán A · c2 Nhân viên A · c3 Nhân viên A bị khóa · c4 không thuộc quán nào · c5 Quản trị quán B.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000c0', 'owner@example.test'),
  ('00000000-0000-0000-0000-0000000000c1', 'admin@example.test'),
  ('00000000-0000-0000-0000-0000000000c2', 'staff@example.test'),
  ('00000000-0000-0000-0000-0000000000c3', 'locked@example.test'),
  ('00000000-0000-0000-0000-0000000000c4', 'nobody@example.test'),
  ('00000000-0000-0000-0000-0000000000c5', 'admin-b@example.test');
insert into public.branches (id) values
  ('00000000-0000-0000-0000-0000000000ca'), ('00000000-0000-0000-0000-0000000000cb');
insert into public.branch_settings (branch_id, branch_name) values
  ('00000000-0000-0000-0000-0000000000ca', 'Quán Thử A'), ('00000000-0000-0000-0000-0000000000cb', 'Quán Thử B');
insert into public.members (branch_id, user_id, is_admin, is_locked) values
  ('00000000-0000-0000-0000-0000000000ca', '00000000-0000-0000-0000-0000000000c1', true, false),
  ('00000000-0000-0000-0000-0000000000ca', '00000000-0000-0000-0000-0000000000c2', false, false),
  ('00000000-0000-0000-0000-0000000000ca', '00000000-0000-0000-0000-0000000000c3', false, true),
  ('00000000-0000-0000-0000-0000000000cb', '00000000-0000-0000-0000-0000000000c5', true, false);
insert into private.owners (user_id) values ('00000000-0000-0000-0000-0000000000c0');

-- Dữ liệu sẵn trước thử (postgres): bảng có thể đã có món thật nên đếm theo tên hư cấu.
insert into public.recipes (name, group_name, sort, sizes, sugars, ices, addons, steps, hidden) values
  ('Món Thử Hiện', 'Nhóm Thử', 1, '{M,L}', '{100,50}', '{binhthuong,it}', true, '[{"kind":"cup"}]', false),
  ('Món Thử Ẩn', 'Nhóm Thử', 2, '{M}', '{100}', '{khong}', false, '[{"kind":"cup"}]', true);
insert into public.recipe_toppings (item, amount, coat) values ('topping_thu', '{"n":1,"unit":"va"}', false)
  on conflict (item) do nothing;

do $$ begin
  -- CHECK chặn dữ liệu sai dạng cả khi ghi bằng quyền cao.
  begin
    insert into public.recipes (name, group_name, sizes, sugars, ices, steps)
      values ('Sai size', 'Nhóm Thử', '{XL}', '{100}', '{it}', '[]');
    assert false, 'size lạ phải bị chặn';
  exception when check_violation then null;
  end;
  begin
    insert into public.recipes (name, group_name, sizes, sugars, ices, steps)
      values ('Rỗng size', 'Nhóm Thử', '{}', '{100}', '{it}', '[]');
    assert false, 'sizes rỗng phải bị chặn';
  exception when check_violation then null;
  end;
  begin
    insert into public.recipes (name, group_name, sizes, sugars, ices, steps)
      values ('Sai đường', 'Nhóm Thử', '{M}', '{40}', '{it}', '[]');
    assert false, 'độ đường lạ phải bị chặn';
  exception when check_violation then null;
  end;
  begin
    insert into public.recipes (name, group_name, sizes, sugars, ices, steps)
      values ('Sai đá', 'Nhóm Thử', '{M}', '{100}', '{vua}', '[]');
    assert false, 'mức đá lạ phải bị chặn';
  exception when check_violation then null;
  end;
  begin
    insert into public.recipes (name, group_name, sizes, sugars, ices, steps)
      values ('Sai bước', 'Nhóm Thử', '{M}', '{100}', '{it}', '{"kind":"cup"}');
    assert false, 'steps không phải mảng phải bị chặn';
  exception when check_violation then null;
  end;
  begin
    update public.recipe_toppings set grams = 0 where item = 'topping_thu';
    assert false, 'gram không dương phải bị chặn';
  exception when check_violation then null;
  end;
  begin
    update public.branch_settings set topping_layout = '{a,b,c}'
      where branch_id = '00000000-0000-0000-0000-0000000000ca';
    assert false, 'CHECK phải chặn layout thiếu khay';
  exception when check_violation then null;
  end;
  assert not has_function_privilege('anon', 'public.set_topping_layout(uuid, text[])', 'execute'),
    'anon không gọi được set_topping_layout';
  assert not has_table_privilege('anon', 'public.recipes', 'select'), 'anon không có quyền đọc recipes';
  assert not has_table_privilege('anon', 'public.recipe_toppings', 'select'), 'anon không có quyền đọc recipe_toppings';
end $$;

-- Chưa đăng nhập: không đọc được gì.
set local role anon;
do $$ begin
  begin
    perform 1 from public.recipes;
    assert false, 'anon phải bị từ chối đọc recipes';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Người không thuộc quán nào và người bị khóa: 0 dòng.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c4"}', true);
do $$ begin
  assert (select count(*) from public.recipes) = 0, 'người không là thành viên không đọc được recipes';
  assert (select count(*) from public.recipe_toppings) = 0, 'người không là thành viên không đọc được toppings';
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c3"}', true);
do $$ begin
  assert (select count(*) from public.recipes) = 0, 'tài khoản bị khóa không đọc được recipes';
  assert (select count(*) from public.recipe_toppings) = 0, 'tài khoản bị khóa không đọc được toppings';
end $$;

-- Nhân viên: đọc món hiện, không thấy món ẩn, không ghi được; không sửa được vị trí khay.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2"}', true);
do $$ begin
  assert exists (select 1 from public.recipes where name = 'Món Thử Hiện'), 'Nhân viên đọc được món';
  assert not exists (select 1 from public.recipes where name = 'Món Thử Ẩn'), 'Nhân viên không thấy món ẩn';
  assert exists (select 1 from public.recipe_toppings where item = 'topping_thu'), 'Nhân viên đọc được liều topping';
  begin
    insert into public.recipes (name, group_name, sizes, sugars, ices, steps)
      values ('Món Lạ', 'Nhóm Thử', '{M}', '{100}', '{it}', '[]');
    assert false, 'Nhân viên không được thêm món';
  exception when insufficient_privilege then null;
  end;
  update public.recipes set name = 'Bị sửa' where name = 'Món Thử Hiện';
  delete from public.recipes where name = 'Món Thử Hiện';
  update public.recipe_toppings set coat = true, grams = 5 where item = 'topping_thu';
  begin
    perform public.set_topping_layout('00000000-0000-0000-0000-0000000000ca',
      '{k1,k2,k3,k4,k5,k6,k7,k8,k9}');
    assert false, 'Nhân viên không được sửa vị trí khay';
  exception when insufficient_privilege then null;
  end;
  update public.branch_settings set topping_layout = '{k1,k2,k3,k4,k5,k6,k7,k8,k9}';
end $$;

-- Quản trị quán A: không ghi Công thức; sửa khay quán mình được, quán B thì không; dữ liệu sai bị chặn.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1"}', true);
do $$ begin
  begin
    insert into public.recipe_toppings (item, amount) values ('topping_la', '{"n":1,"unit":"va"}');
    assert false, 'Quản trị quán không được thêm liều topping';
  exception when insufficient_privilege then null;
  end;
  update public.recipes set hidden = true where name = 'Món Thử Hiện';
  begin
    perform public.set_topping_layout('00000000-0000-0000-0000-0000000000cb',
      '{k1,k2,k3,k4,k5,k6,k7,k8,k9}');
    assert false, 'Quản trị quán A không được sửa khay quán B';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.set_topping_layout('00000000-0000-0000-0000-0000000000ca',
      '{k1,k1,k3,k4,k5,k6,k7,k8,k9}');
    assert false, 'khay trùng phải lỗi';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.set_topping_layout('00000000-0000-0000-0000-0000000000ca',
      '{k1,k2,k3,k4,k5,k6,k7,k8}');
    assert false, 'thiếu khay phải lỗi';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.set_topping_layout('00000000-0000-0000-0000-0000000000ca',
      '{k1,k2,k3,k4,k5,k6,k7,k8,null}');
    assert false, 'khay null phải lỗi';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.set_topping_layout('00000000-0000-0000-0000-0000000000ca',
      '{k1,k2,k3,k4,k5,k6,k7,k8,"K 9"}');
    assert false, 'id sai dạng phải lỗi';
  exception when sqlstate '22023' then null;
  end;
  perform public.set_topping_layout('00000000-0000-0000-0000-0000000000ca',
    '{k9,k2,k3,k4,k5,k6,k7,k8,k1}');
  assert (select topping_layout[1] from public.branch_settings
          where branch_id = '00000000-0000-0000-0000-0000000000ca') = 'k9', 'Quản trị quán sửa được khay quán mình';
end $$;

-- Quản trị cấp cao: thấy món ẩn, ghi được Công thức, đặt lại khay về mặc định (null).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c0"}', true);
do $$ begin
  assert exists (select 1 from public.recipes where name = 'Món Thử Ẩn'), 'cấp cao thấy món ẩn';
  insert into public.recipes (name, group_name, sizes, sugars, ices, steps)
    values ('Món Cấp Cao', 'Nhóm Thử', '{L}', '{0}', '{khong}', '[]');
  update public.recipe_toppings set coat = true where item = 'topping_thu';
  perform public.set_topping_layout('00000000-0000-0000-0000-0000000000cb', null);
end $$;
reset role;

do $$ begin
  assert (select name from public.recipes where name in ('Món Thử Hiện', 'Bị sửa')) = 'Món Thử Hiện',
    'Nhân viên không sửa/xóa được món';
  assert not (select hidden from public.recipes where name = 'Món Thử Hiện'), 'Quản trị quán không ẩn được món';
  assert exists (select 1 from public.recipes where name = 'Món Cấp Cao'), 'cấp cao thêm được món';
  assert (select coat from public.recipe_toppings where item = 'topping_thu'), 'cấp cao sửa được liều topping';
  assert (select grams from public.recipe_toppings where item = 'topping_thu') is null, 'Nhân viên không sửa được gram của liều';
  assert (select topping_layout[1] from public.branch_settings
          where branch_id = '00000000-0000-0000-0000-0000000000ca') = 'k9', 'Nhân viên ghi thẳng không đổi được khay';
  assert exists (select 1 from public.audit_log where table_name = 'branch_settings'
                 and branch_id = '00000000-0000-0000-0000-0000000000ca'
                 and new_data ->> 'topping_layout' is not null), 'đổi khay có Nhật ký';
end $$;

-- Cấp cao bị khóa mất quyền đọc/ghi.
insert into public.members (branch_id, user_id, is_locked)
  values ('00000000-0000-0000-0000-0000000000cb', '00000000-0000-0000-0000-0000000000c0', true);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c0"}', true);
do $$ begin
  assert (select count(*) from public.recipes) = 0, 'cấp cao bị khóa không đọc được';
  update public.recipes set name = 'Khóa sửa' where name = 'Món Cấp Cao';
end $$;
reset role;
do $$ begin
  assert exists (select 1 from public.recipes where name = 'Món Cấp Cao'), 'cấp cao bị khóa không sửa được';
end $$;

rollback;
