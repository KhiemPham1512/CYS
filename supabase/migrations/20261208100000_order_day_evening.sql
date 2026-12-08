-- Ngày của đơn: đặt từ 18h (giờ VN) cũng là đơn ngày mai, kể cả hôm không Kiểm kho.
-- Giống businessDay ở app (src/orders/orders.ts). Vẫn tăng theo placed_at nên receive_order_line giữ nguyên.
create or replace function private.order_day(p_branch uuid, p_placed timestamptz)
returns date
language sql stable security definer set search_path = '' as $$
  select (p_placed at time zone 'Asia/Ho_Chi_Minh')::date
    + case when extract(hour from p_placed at time zone 'Asia/Ho_Chi_Minh') >= 18 or exists (
        select 1 from public.stock_movements s
        where s.branch_id = p_branch and s.kind = 'count' and s.created_at < p_placed
          and (s.created_at at time zone 'Asia/Ho_Chi_Minh')::date = (p_placed at time zone 'Asia/Ho_Chi_Minh')::date
          and not exists (select 1 from public.stock_movements v where v.voids_id = s.id)
      ) then 1 else 0 end;
$$;
revoke execute on function private.order_day(uuid, timestamptz) from public, anon, authenticated;
