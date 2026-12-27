begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000e', 'e@example.test');
insert into public.branches (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1');
insert into public.members (branch_id, user_id) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000e');
insert into public.item_groups (id, branch_id, name) values
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1', 'Nhóm A');
insert into public.items (id, branch_id, group_id, name, unit, track_mfg_date, shelf_life, shelf_life_unit) values
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'Món hạn ngày', 'Hộp', false, 15, 'day'),
  ('00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'Món hạn tháng', 'Hộp', false, 6, 'month');
insert into public.purchase_orders (id, branch_id, group_id, created_by, placed_at) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000000a', now()),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000000a', now() + interval '1 day'),
  ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000000a', now() + interval '2 days');
insert into public.purchase_order_lines (id, order_id, branch_id, item_id, qty) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a4', 5),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 5),
  ('00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 5);

set local role authenticated;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e"}', true);
do $$ begin
  begin
    perform public.receive_order_line('00000000-0000-0000-0000-0000000000e2', 5, 0, null::date);
    assert false, 'người quán khác không nhận được';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.settle_owed('00000000-0000-0000-0000-0000000000a3', 1, null::date);
    assert false, 'người quán khác không nhận bù được, không lộ tên món';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
do $$ begin
  begin
    perform public.receive_order_lines('[
      {"line_id":"00000000-0000-0000-0000-0000000000e1","received":5,"damaged":0,"mfg":null},
      {"line_id":"00000000-0000-0000-0000-0000000000e2","received":5,"damaged":0,"mfg":null}]');
    assert false, 'món hạn theo ngày thiếu Ngày sản xuất phải bị chặn';
  exception when sqlstate '22023' then
    assert sqlerrm = 'Cần nhập Ngày sản xuất: Món hạn ngày', sqlerrm;
  end;
  assert (select count(*) from public.purchase_receipts) = 0, 'cả lô không lưu dòng nào';
  begin
    perform public.receive_order_line('00000000-0000-0000-0000-0000000000e2', 5, 0, null::date);
    assert false, 'gọi từng dòng cũng bị chặn';
  exception when sqlstate '22023' then null;
  end;

  perform public.receive_order_line('00000000-0000-0000-0000-0000000000e1', 5, 0, null::date);
  perform public.receive_order_line('00000000-0000-0000-0000-0000000000e2', 3, 0, current_date - 1);

  begin
    perform public.receive_order_line('00000000-0000-0000-0000-0000000000e3', 5, 0, null::date);
    assert false, 'đơn thứ hai cũng bị chặn như đơn đầu';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.settle_owed_lines('[{"item_id":"00000000-0000-0000-0000-0000000000a3","qty":1,"mfg":null}]');
    assert false, 'nhận bù thiếu Ngày sản xuất phải bị chặn';
  exception when sqlstate '22023' then
    assert sqlerrm = 'Cần nhập Ngày sản xuất: Món hạn ngày', sqlerrm;
  end;
  perform public.settle_owed('00000000-0000-0000-0000-0000000000a3', 2, current_date - 1);

  perform public.receive_order_line('00000000-0000-0000-0000-0000000000e3', 0, 0, null::date);
  assert (select count(*) from public.purchase_receipts) = 3, 'thiếu trọn món thì không đòi ngày';
end $$;

rollback;
