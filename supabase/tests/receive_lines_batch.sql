-- Nhận hàng / nhận bù cả Nhóm trong một giao dịch (migration 20261220100000). Chạy cả file; rollback ở cuối. Lỗi = assert sai.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'c@example.test'),
  ('00000000-0000-0000-0000-00000000000e', 'e@example.test');
insert into public.branches (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1');
insert into public.members (branch_id, user_id, is_locked) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', false),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000c', true),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000e', false);
insert into public.item_groups (id, branch_id, name) values
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1', 'Nhóm A');
insert into public.items (id, branch_id, group_id, name, unit, track_mfg_date) values
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'Món theo dõi', 'Hộp', true),
  ('00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'Món thường', 'Hộp', false);
insert into public.purchase_orders (id, branch_id, group_id, created_by, placed_at) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000000a', now()),
  -- Đơn ngày sau (rỗng): Nhân viên nhận được đơn hôm nay.
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000000a', now() + interval '1 day');
insert into public.purchase_order_lines (id, order_id, branch_id, item_id, qty) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 10),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a4', 5);

-- anon không gọi được.
set local role anon;
do $$ begin
  begin
    perform public.receive_order_lines('[]'::jsonb);
    assert false, 'anon không gọi receive_order_lines';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.settle_owed_lines('[]'::jsonb);
    assert false, 'anon không gọi settle_owed_lines';
  exception when insufficient_privilege then null;
  end;
end $$;

set local role authenticated;
-- Người Chi nhánh khác không nhận được dòng của Chi nhánh A.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e"}', true);
do $$ begin
  begin
    perform public.receive_order_lines('[{"line_id":"00000000-0000-0000-0000-0000000000e2","received":5,"damaged":0,"mfg":null}]');
    assert false, 'Chi nhánh B không nhận được';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Thành viên bị khóa của chính quán không nhận được.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c"}', true);
do $$ begin
  begin
    perform public.receive_order_lines('[{"line_id":"00000000-0000-0000-0000-0000000000e2","received":5,"damaged":0,"mfg":null}]');
    assert false, 'tài khoản bị khóa không nhận được';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
do $$ begin
  -- Đầu vào không phải mảng / rỗng / quá 200 dòng.
  begin
    perform public.receive_order_lines('{}'::jsonb);
    assert false, 'không phải mảng phải bị chặn';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.receive_order_lines('[]'::jsonb);
    assert false, 'mảng rỗng phải bị chặn';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.settle_owed_lines((select jsonb_agg('{}'::jsonb) from generate_series(1, 201)));
    assert false, 'quá 200 dòng phải bị chặn';
  exception when sqlstate '22023' then null;
  end;

  -- Dòng sau lỗi (thiếu Ngày sản xuất) thì dòng trước cũng không lưu.
  begin
    perform public.receive_order_lines('[
      {"line_id":"00000000-0000-0000-0000-0000000000e2","received":5,"damaged":0,"mfg":null},
      {"line_id":"00000000-0000-0000-0000-0000000000e1","received":10,"damaged":0,"mfg":null}]');
    assert false, 'thiếu Ngày sản xuất phải bị chặn';
  exception when sqlstate '22023' then null;
  end;
  assert (select count(*) from public.purchase_receipts) = 0, 'lỗi thì không dòng nào được nhận';

  -- Nhận cả Nhóm một lần.
  perform public.receive_order_lines('[
    {"line_id":"00000000-0000-0000-0000-0000000000e1","received":7,"damaged":2,"mfg":"2026-11-10"},
    {"line_id":"00000000-0000-0000-0000-0000000000e2","received":5,"damaged":0,"mfg":null}]');
  assert (select count(*) from public.purchase_receipts) = 2, 'nhận đủ 2 dòng';
  assert (select qty from public.stock_movements where order_line_id = '00000000-0000-0000-0000-0000000000e1') = 5, 'vào kho phần tốt';
  assert (select qty from public.supplier_owed where kind = 'short') = 3, 'Thiếu 3';

  -- Nhận lại dòng đã nhận: trùng.
  begin
    perform public.receive_order_lines('[{"line_id":"00000000-0000-0000-0000-0000000000e2","received":5,"damaged":0,"mfg":null}]');
    assert false, 'nhận lần hai phải bị chặn';
  exception when unique_violation then null;
  end;

  -- Nhận bù: dòng sau quá số chờ thì dòng trước cũng không lưu (chờ 5).
  begin
    perform public.settle_owed_lines('[
      {"item_id":"00000000-0000-0000-0000-0000000000a3","qty":2,"mfg":"2026-11-12"},
      {"item_id":"00000000-0000-0000-0000-0000000000a3","qty":4,"mfg":"2026-11-12"}]');
    assert false, 'nhận bù quá số chờ phải bị chặn';
  exception when sqlstate '22023' then null;
  end;
  assert (select count(*) from public.supplier_owed where kind = 'settled') = 0, 'lỗi thì không nhận bù dòng nào';
  perform public.settle_owed_lines('[{"item_id":"00000000-0000-0000-0000-0000000000a3","qty":2,"mfg":"2026-11-12"}]');
  assert (select sum(case when kind = 'settled' then -qty else qty end) from public.supplier_owed) = 3, 'còn chờ 3';
end $$;

-- Người Chi nhánh khác không nhận bù được.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e"}', true);
do $$ begin
  begin
    perform public.settle_owed_lines('[{"item_id":"00000000-0000-0000-0000-0000000000a3","qty":1,"mfg":"2026-11-12"}]');
    assert false, 'Chi nhánh B không nhận bù được';
  exception when insufficient_privilege then null;
  end;
end $$;

rollback;
