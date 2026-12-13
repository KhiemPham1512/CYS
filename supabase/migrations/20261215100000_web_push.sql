-- Web Push (iPhone đã Thêm vào MH chính, Chrome/Edge/Firefox): đăng ký của trình duyệt lưu chung push_devices,
-- token = endpoint, kèm khóa p256dh/auth để mã hóa nội dung; send-push gửi qua Web Push thay vì FCM khi có khóa.
-- Đe dọa (G1): đăng ký endpoint trỏ tới máy bất kỳ để Edge Function gọi hộ (SSRF) → chỉ nhận https tới dịch vụ push
-- của Apple/Google/Mozilla/Microsoft, send-push kiểm lại lần nữa trước khi gọi; khóa rác/quá dài → kiểm dạng base64url
-- và độ dài; đọc/xóa đăng ký người khác → như push_devices: bảng không cấp quyền, RPC chỉ chạm dòng của mình.
alter table public.push_devices
  add column p256dh text check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  add column auth text check (auth ~ '^[A-Za-z0-9_-]{16,32}$'),
  add constraint push_devices_web_keys check ((p256dh is null) = (auth is null)),
  add constraint push_devices_web_endpoint check (
    p256dh is null
    or token ~ '^https://(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)/'
  );

create function public.register_web_push(p_endpoint text, p_p256dh text, p_auth text)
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
  if p_p256dh is null or p_auth is null then
    raise exception 'missing keys' using errcode = '22023';
  end if;
  insert into public.push_devices (token, user_id, updated_at, p256dh, auth)
  values (p_endpoint, v_user, clock_timestamp(), p_p256dh, p_auth)
  on conflict (token) do update
    set user_id = v_user, updated_at = clock_timestamp(), p256dh = excluded.p256dh, auth = excluded.auth;
  delete from public.push_devices d
  where d.user_id = v_user
    and d.token not in (
      select k.token from public.push_devices k where k.user_id = v_user order by k.updated_at desc limit 5
    );
end;
$$;

revoke all on function public.register_web_push(text, text, text) from public, anon;
grant execute on function public.register_web_push(text, text, text) to authenticated;
