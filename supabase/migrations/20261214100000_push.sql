-- Thông báo đẩy Android (FCM): mỗi máy đăng ký một token gắn với người đang đăng nhập; Edge Function send-push gửi
-- (1) tin Bàn giao ca mới cho người khác trong quán, (2) Hạn dùng mỗi 7h sáng giờ VN, (3) bản app mới (script đăng APK).
-- Đe dọa (G1): đọc token người khác → bảng không cấp quyền nào cho app, chỉ RPC chạm đúng dòng của mình;
-- người ngoài gọi send-push để gửi bừa → trigger/cron gửi kèm khóa bí mật sinh trong Vault (không nằm trong repo),
-- Edge Function kiểm qua push_secret_ok (chỉ service_role gọi); bản app mới chỉ Quản trị cấp cao gửi;
-- tài khoản bị khóa vẫn nhận → người nhận lọc theo members.is_locked lúc gửi; máy chung → đăng ký lại chuyển token sang
-- người đăng nhập sau, đăng xuất thì xóa token; token rác/quá nhiều → kiểm độ dài, mỗi người giữ 5 máy mới nhất.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

create table public.push_devices (
  token text primary key check (char_length(token) between 20 and 4096 and token !~ '\s'),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  updated_at timestamptz not null default now()
);
create index push_devices_user on public.push_devices (user_id);
alter table public.push_devices enable row level security;
revoke all on public.push_devices from anon, authenticated;

create function public.register_push_device(p_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  -- clock_timestamp: nhiều lần đăng ký trong một giao dịch vẫn xếp đúng máy mới nhất.
  insert into public.push_devices (token, user_id, updated_at) values (p_token, v_user, clock_timestamp())
  on conflict (token) do update set user_id = v_user, updated_at = clock_timestamp();
  delete from public.push_devices d
  where d.user_id = v_user
    and d.token not in (
      select k.token from public.push_devices k where k.user_id = v_user order by k.updated_at desc limit 5
    );
end;
$$;

create function public.unregister_push_device(p_token text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_devices where token = p_token and user_id = (select auth.uid());
$$;

revoke all on function public.register_push_device(text) from public, anon;
revoke all on function public.unregister_push_device(text) from public, anon;
grant execute on function public.register_push_device(text) to authenticated;
grant execute on function public.unregister_push_device(text) to authenticated;

-- Khóa bí mật giữa DB và send-push: sinh ngẫu nhiên ngay trong DB, không ai phải chép tay.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'push_secret', 'DB gọi Edge Function send-push')
where not exists (select 1 from vault.secrets where name = 'push_secret');

create function public.push_secret_ok(p_secret text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select s.decrypted_secret = p_secret from vault.decrypted_secrets s where s.name = 'push_secret'),
    false
  );
$$;
revoke all on function public.push_secret_ok(text) from public, anon, authenticated;
grant execute on function public.push_secret_ok(text) to service_role;

-- Gọi send-push bất đồng bộ (pg_net): lỗi gửi không làm hỏng việc ghi tin nhắn.
create function private.push_call(p_body jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text := (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'push_secret');
begin
  if v_secret is null then
    return;
  end if;
  perform net.http_post(
    url := 'https://ffvfeyrpagxxmqjclmij.supabase.co/functions/v1/send-push',
    body := p_body,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    timeout_milliseconds := 10000
  );
end;
$$;
revoke all on function private.push_call(jsonb) from public, anon, authenticated;

create function private.push_shift_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.push_call(jsonb_build_object('kind', 'shift', 'message_id', new.id));
  return new;
end;
$$;
revoke all on function private.push_shift_message() from public, anon, authenticated;

create trigger shift_messages_push
  after insert on public.shift_messages
  for each row execute function private.push_shift_message();

-- 00:00 UTC = 7h sáng giờ Việt Nam (cùng mốc reset Chưa kiểm).
select cron.schedule('push-expiry', '0 0 * * *', $$select private.push_call('{"kind":"expiry"}'::jsonb)$$);
