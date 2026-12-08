-- Bàn giao ca: tin nhắn của Người dùng trong Chi nhánh. Dòng thời gian (Ghi dùng, Đang dùng tự Hết, tin nhắn) gộp ở app
-- từ bảng sẵn có, không lưu sự kiện riêng. Thành viên đang hoạt động đọc/gửi tin của quán mình; không ai sửa tin;
-- chỉ Quản trị quán xóa (dọn tin rác). Người gửi luôn là chính mình (created_by do máy chủ đặt).
create table public.shift_messages (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id) on delete cascade,
  body text not null check (char_length(body) <= 1000 and btrim(body) <> ''),
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now()
);
create index shift_messages_branch_at on public.shift_messages (branch_id, created_at);

alter table public.shift_messages enable row level security;
revoke all on public.shift_messages from anon, authenticated;
grant select, delete on public.shift_messages to authenticated;
grant insert (branch_id, body) on public.shift_messages to authenticated;

create policy "members read shift messages" on public.shift_messages
  for select to authenticated using (private.is_active_member(branch_id));
create policy "members send shift messages" on public.shift_messages
  for insert to authenticated
  with check (private.is_active_member(branch_id) and created_by = (select auth.uid()));
-- Policy chạy dưới quyền người gọi nên cần quyền gọi hàm (như is_active_member); hàm chỉ trả lời về chính người gọi.
grant execute on function private.is_branch_admin(uuid) to authenticated;
create policy "admins delete shift messages" on public.shift_messages
  for delete to authenticated using (private.is_branch_admin(branch_id));

alter publication supabase_realtime add table public.shift_messages;
