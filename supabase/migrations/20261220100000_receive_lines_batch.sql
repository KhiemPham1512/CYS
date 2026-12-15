-- Nhận hàng / nhận bù cả Nhóm trong MỘT lệnh, một giao dịch: trước đây app gọi từng dòng nối tiếp (chậm, món biến mất lần lượt, lỗi giữa chừng thì lưu một nửa).
-- security invoker: quyền và kiểm tra vẫn nằm ở receive_order_line / settle_owed (security definer, tự kiểm thành viên Chi nhánh).
-- Đường lùi: drop function public.receive_order_lines(jsonb); drop function public.settle_owed_lines(jsonb); (app cũ vẫn gọi hàm từng dòng).

create or replace function public.receive_order_lines(p_lines jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_line jsonb;
begin
  if jsonb_typeof(p_lines) is distinct from 'array'
     or jsonb_array_length(p_lines) not between 1 and 200 then
    raise exception 'Danh sách nhận không hợp lệ' using errcode = '22023';
  end if;
  for v_line in select value from jsonb_array_elements(p_lines) loop
    perform public.receive_order_line(
      (v_line->>'line_id')::uuid,
      (v_line->>'received')::numeric,
      (v_line->>'damaged')::numeric,
      (v_line->>'mfg')::date
    );
  end loop;
end $$;

create or replace function public.settle_owed_lines(p_lines jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_line jsonb;
begin
  if jsonb_typeof(p_lines) is distinct from 'array'
     or jsonb_array_length(p_lines) not between 1 and 200 then
    raise exception 'Danh sách nhận bù không hợp lệ' using errcode = '22023';
  end if;
  for v_line in select value from jsonb_array_elements(p_lines) loop
    perform public.settle_owed(
      (v_line->>'item_id')::uuid,
      (v_line->>'qty')::numeric,
      (v_line->>'mfg')::date
    );
  end loop;
end $$;

revoke all on function public.receive_order_lines(jsonb) from public, anon;
revoke all on function public.settle_owed_lines(jsonb) from public, anon;
grant execute on function public.receive_order_lines(jsonb) to authenticated;
grant execute on function public.settle_owed_lines(jsonb) to authenticated;
