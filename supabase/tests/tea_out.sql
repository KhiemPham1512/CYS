begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'c@example.test'),
  ('00000000-0000-0000-0000-00000000000e', 'e@example.test'),
  ('00000000-0000-0000-0000-00000000000f', 'f@example.test');
insert into public.branches (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1');
insert into public.branch_settings (branch_id, branch_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Quán A');
insert into public.members (branch_id, user_id, is_locked) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', false),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000c', true),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000e', false);
insert into private.owners (user_id) values ('00000000-0000-0000-0000-00000000000f');
insert into public.item_groups (id, branch_id, name) values
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1', 'Nhóm A'),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000b1', 'Nhóm B');
insert into public.items (id, branch_id, group_id, name, unit, sheet) values
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'Trà một', 'Bao', '{"tea": true}'),
  ('00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'Không phải trà', 'Bao', '{}'),
  ('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b2', 'Trà quán B', 'Bao', '{"tea": true}');

set local role authenticated;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
do $$
declare
  v_today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_line jsonb := jsonb_build_object('item_id', '00000000-0000-0000-0000-0000000000a3', 'mfg_date', v_today - 5, 'qty', 2);
  bad jsonb;
begin
  perform public.save_tea_out('00000000-0000-0000-0000-0000000000a1', v_today, 'ca12', jsonb_build_array(v_line));
  perform public.save_tea_out('00000000-0000-0000-0000-0000000000a1', v_today, 'ca3', jsonb_build_array(v_line));
  perform public.save_tea_out('00000000-0000-0000-0000-0000000000a1', v_today, 'ca12',
    jsonb_build_array(v_line || '{"qty":3}', v_line || jsonb_build_object('mfg_date', v_today - 3)));
  assert (select sum(qty) from public.tea_out_lines where slot = 'ca12') = 5, 'lưu lại thay trọn ca';
  assert (select sum(qty) from public.tea_out_lines where slot = 'ca3') = 2, 'ca kia giữ nguyên';

  foreach bad in array array[
    v_line || '{"item_id":"00000000-0000-0000-0000-0000000000a4"}',
    v_line || '{"item_id":"00000000-0000-0000-0000-0000000000b3"}',
    v_line || '{"qty":-1}',
    v_line || '{"qty":0}',
    v_line || '{"qty":1000}',
    v_line || '{"qty":"NaN"}',
    v_line || '{"qty":null}',
    v_line || '{"mfg_date":null}',
    v_line - 'mfg_date',
    v_line || jsonb_build_object('mfg_date', v_today + 1)
  ] loop
    begin
      perform public.save_tea_out('00000000-0000-0000-0000-0000000000a1', v_today, 'ca12', jsonb_build_array(bad));
      assert false, 'dòng xấu phải bị chặn: ' || bad::text;
    exception when sqlstate '22023' then null;
    end;
  end loop;

  begin
    perform public.save_tea_out('00000000-0000-0000-0000-0000000000a1', v_today, 'ca12', jsonb_build_array(v_line, v_line));
    assert false, 'trùng Ngày sản xuất';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.save_tea_out('00000000-0000-0000-0000-0000000000a1', v_today, 'ca12', jsonb_build_array(
      v_line, v_line || jsonb_build_object('mfg_date', v_today - 1), v_line || jsonb_build_object('mfg_date', v_today - 2)));
    assert false, 'quá 2 Ngày sản xuất';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.save_tea_out('00000000-0000-0000-0000-0000000000a1', v_today, 'ca12',
      (select jsonb_agg(v_line) from generate_series(1, 21)));
    assert false, 'quá 20 dòng';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.save_tea_out('00000000-0000-0000-0000-0000000000a1', v_today - 2, 'ca12', jsonb_build_array(v_line));
    assert false, 'ngày quá cũ';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.save_tea_out('00000000-0000-0000-0000-0000000000a1', v_today + 1, 'ca12', jsonb_build_array(v_line));
    assert false, 'ngày mai';
  exception when sqlstate '22023' then null;
  end;
  assert (select sum(qty) from public.tea_out_lines) = 7, 'lần lưu lỗi không xóa số cũ';

  perform public.save_tea_out('00000000-0000-0000-0000-0000000000a1', v_today - 1, 'ca3', jsonb_build_array(v_line));

  begin
    perform public.save_tea_out('00000000-0000-0000-0000-0000000000a1', v_today - 1, 'ca3',
      jsonb_build_array(v_line || jsonb_build_object('mfg_date', v_today)));
    assert false, 'Ngày sản xuất sau ngày của phiếu';
  exception when sqlstate '22023' then null;
  end;

  begin
    insert into public.tea_out_lines (branch_id, day, slot, item_id, qty)
      values ('00000000-0000-0000-0000-0000000000a1', v_today, 'ca3', '00000000-0000-0000-0000-0000000000a3', 1);
    assert false, 'không ghi thẳng vào bảng';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.tea_out_lines;
    assert false, 'không xóa thẳng';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.update_branch('00000000-0000-0000-0000-0000000000a1', 'Quán A', '', '', '', null, 'x', 'y');
    assert false, 'thành viên thường không sửa tiêu đề';
  exception when insufficient_privilege then null;
  end;
end $$;

do $$
declare
  v_today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  who text;
begin
  foreach who in array array['00000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-00000000000c'] loop
    perform set_config('request.jwt.claims', jsonb_build_object('sub', who)::text, true);
    assert (select count(*) from public.tea_out_lines) = 0, 'người quán khác hoặc bị khóa không đọc được';
    begin
      perform public.save_tea_out('00000000-0000-0000-0000-0000000000a1', v_today, 'ca12', '[]');
      assert false, 'không ghi được';
    exception when insufficient_privilege then null;
    end;
  end loop;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000f"}', true);
do $$ begin
  perform public.update_branch('00000000-0000-0000-0000-0000000000a1', 'Quán A', '', '', '', null, '出', '存');
  perform public.update_branch('00000000-0000-0000-0000-0000000000a1', 'Quán A', '', '', '');
end $$;
reset role;
do $$ begin
  assert (select sheet ->> 'tea_out_zh' = '出' and sheet ->> 'tea_stock_zh' = '存'
          from public.branch_settings where branch_id = '00000000-0000-0000-0000-0000000000a1'),
    'app cũ lưu không xóa tiêu đề trà';
end $$;

set local role authenticated;
do $$ begin
  perform public.reset_branch_activity('00000000-0000-0000-0000-0000000000a1', 'Quán A');
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.tea_out_lines
          where branch_id = '00000000-0000-0000-0000-0000000000a1') = 0, 'xóa phát sinh xóa cả phiếu trà';
end $$;

rollback;
