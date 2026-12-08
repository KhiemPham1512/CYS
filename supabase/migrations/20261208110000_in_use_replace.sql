-- Đang dùng: mỗi món chỉ một đơn vị đang dùng. Khui mới (Ghi dùng, Kiểm kho đếm ít hơn) thì dòng cũ của cùng món
-- tự Hết với lý do 'replaced' (Nhật ký hiện "Hệ thống thay đổi"); Người dùng bấm "Hết" giữ 'manual'.
alter table public.in_use
  add column ended_reason text not null default 'manual' check (ended_reason in ('manual', 'replaced'));

-- Dọn dữ liệu cũ: mỗi món giữ dòng mở mới nhất, các dòng mở cũ hơn Hết (không xóa dòng nào).
update public.in_use u set ended_at = now(), ended_reason = 'replaced'
where u.ended_at is null and exists (
  select 1 from public.in_use n
  where n.branch_id = u.branch_id and n.item_id = u.item_id and n.ended_at is null
    and (n.opened_on, n.created_at, n.id) > (u.opened_on, u.created_at, u.id)
);

drop index public.in_use_open;
create unique index in_use_open on public.in_use (branch_id, item_id) where ended_at is null;

-- Chạy TRƯỚC khi ghi dòng mới, nên một lệnh thêm nhiều dòng cùng món thì dòng sau cùng thắng.
-- Không tự kiểm quyền: lệnh insert vẫn qua RLS sau trigger; bị chặn thì cả lệnh (kể cả update này) bị hủy.
create function private.in_use_replace()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.in_use set ended_at = now(), ended_reason = 'replaced'
  where branch_id = new.branch_id and item_id = new.item_id and ended_at is null;
  return new;
end $$;
revoke all on function private.in_use_replace() from public;

create trigger in_use_replace before insert on public.in_use
  for each row execute function private.in_use_replace();
