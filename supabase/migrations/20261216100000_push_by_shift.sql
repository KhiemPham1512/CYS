-- Thông báo theo ca: (1) Hạn dùng gửi lúc vào Ca 1 của từng quán (thay tin 7h sáng chung), (2) Ghi dùng báo người khác
-- trong quán, gom các lần ghi tới khi người đó ngừng 10 giây, chỉ trong giờ ca. Tin Có bản mới bỏ hẳn (send-push).
-- Đe dọa (G1): app gọi hàm nhận hàng đợi để nuốt/đọc tin của người khác → claim_use_push chỉ service_role;
-- người ngoài gọi send-push kind use bừa → vẫn cần x-push-secret như cũ, và hàm chỉ gửi khi hàng đợi có dòng thật;
-- tin lọt sang quán khác → hàng đợi khóa theo (quán, người ghi), send-push đọc sổ đúng quán + người đó;
-- ghi nhiều món dồn tin → một lời gọi mỗi lệnh insert, gom bằng hàng đợi; lỗi thông báo làm hỏng Ghi dùng → trigger nuốt lỗi.

-- Ca đang chạy (1..3) tại thời điểm p_at theo giờ Việt Nam, null khi ngoài giờ ca.
create function private.shift_of(p_shifts time[], p_at timestamptz)
returns int
language sql stable set search_path = '' as $$
  select n from generate_series(1, 3) n
  where (p_at at time zone 'Asia/Ho_Chi_Minh')::time >= p_shifts[2 * n - 1]
    and (p_at at time zone 'Asia/Ho_Chi_Minh')::time < p_shifts[2 * n]
  order by n
  limit 1
$$;
revoke all on function private.shift_of(time[], timestamptz) from public, anon, authenticated;

-- ---------- Ghi dùng ----------
create table private.use_push_queue (
  branch_id uuid not null references public.branches (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  first_at timestamptz not null,
  last_at timestamptz not null,
  primary key (branch_id, user_id)
);
revoke all on private.use_push_queue from public, anon, authenticated;

-- Mỗi lệnh insert có dòng Ghi dùng: đẩy mốc last_at (đếm lại 10 giây) và gọi send-push; send-push chờ rồi mới nhận.
-- Dòng còn sót quá 2 phút (lời gọi trước bị lỗi) thì bắt đầu lô mới, không gửi lại món cũ.
create function private.queue_use_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  for r in
    select distinct n.branch_id, n.created_by
    from new_rows n
    join public.branch_settings s on s.branch_id = n.branch_id
    where n.kind = 'use' and private.shift_of(s.shifts, now()) is not null
  loop
    insert into private.use_push_queue as q (branch_id, user_id, first_at, last_at)
    values (r.branch_id, r.created_by, now(), now())
    on conflict (branch_id, user_id) do update set
      first_at = case when q.last_at < now() - interval '2 minutes' then excluded.first_at else q.first_at end,
      last_at = excluded.last_at;
    perform private.push_call(jsonb_build_object('kind', 'use', 'branch_id', r.branch_id, 'user_id', r.created_by));
  end loop;
  return null;
exception when others then
  raise warning 'queue_use_push: %', sqlerrm; -- thông báo hỏng không được chặn Ghi dùng
  return null;
end;
$$;
revoke all on function private.queue_use_push() from public, anon, authenticated;

create trigger stock_movements_use_push
  after insert on public.stock_movements
  referencing new table as new_rows
  for each statement execute function private.queue_use_push();

-- send-push gọi sau khi chờ: nhận (xóa) lô khi người đó đã ngừng ghi 10 giây; trả mốc bắt đầu lô và ca của lần ghi cuối.
-- Không trả dòng nào = còn đang ghi (lời gọi sau sẽ nhận) hoặc lô đã được nhận.
-- shortcut: nhận lô rồi mới gửi, send-push lỗi giữa chừng thì lô đó mất tin; mỗi lần ghi là một lời gọi chờ 11 giây
-- (Free: 500k lời gọi/tháng), quán đông thì gom bằng cron theo giây thay cho chờ trong Edge Function.
create function public.claim_use_push(p_branch uuid, p_user uuid)
returns table (since timestamptz, shift int)
language sql
security definer
set search_path = ''
as $$
  with c as (
    delete from private.use_push_queue q
    where q.branch_id = p_branch and q.user_id = p_user and q.last_at <= now() - interval '10 seconds'
    returning q.first_at, q.last_at
  )
  select c.first_at, private.shift_of(s.shifts, c.last_at)
  from c join public.branch_settings s on s.branch_id = p_branch
$$;
revoke all on function public.claim_use_push(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_use_push(uuid, uuid) to service_role;

-- ---------- Hạn dùng ----------
create table private.expiry_push_days (
  branch_id uuid primary key references public.branches (id) on delete cascade,
  last_on date not null
);
revoke all on private.expiry_push_days from public, anon, authenticated;

-- Chạy mỗi 5 phút: quán đang trong Ca 1 mà hôm nay chưa báo thì đánh dấu rồi gửi (mỗi quán tối đa một tin một ngày).
-- shortcut: đánh dấu trước khi gửi nên send-push lỗi thì quán mất tin hôm đó (không gửi trùng); cần chắc chắn thì
-- send-push ghi ngày đã gửi thay cho cron.
create function private.push_expiry_due()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
begin
  with due as (
    select s.branch_id from public.branch_settings s where private.shift_of(s.shifts, now()) = 1
  ), marked as (
    insert into private.expiry_push_days as d (branch_id, last_on)
    select due.branch_id, (now() at time zone 'Asia/Ho_Chi_Minh')::date from due
    on conflict (branch_id) do update set last_on = excluded.last_on where d.last_on < excluded.last_on
    returning d.branch_id
  )
  select array_agg(marked.branch_id) into v_ids from marked;
  if v_ids is not null then
    perform private.push_call(jsonb_build_object('kind', 'expiry', 'branch_ids', to_jsonb(v_ids)));
  end if;
end;
$$;
revoke all on function private.push_expiry_due() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'push-expiry';
select cron.schedule('push-expiry-shift', '*/5 * * * *', $$select private.push_expiry_due()$$);
