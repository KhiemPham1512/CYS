-- Thứ tự món cách nhau 1024 (1, 2, 3 → 1024, 2048, 3072) để form "đứng sau món…" chen món vào giữa
-- mà chỉ ghi đúng một dòng (SORT_GAP ở src/catalog/itemFormModel.ts). Giữ nguyên thứ tự hiện tại.
-- Mặc định cũ 1000 sẽ rơi vào giữa danh sách sau khi giãn: đổi sang số lớn để món thêm không qua form vẫn nằm cuối.
-- Tắt Nhật ký trong lúc giãn: đây là đổi cách đánh số, không phải ai dời món.
-- Lùi: update public.items set sort_order = sort_order / 1024; (thứ tự tương đối không đổi).
begin;
alter table public.items disable trigger audit_items;
update public.items set sort_order = sort_order * 1024 where sort_order < 1000000;
alter table public.items alter column sort_order set default 1000000000;
alter table public.items enable trigger audit_items;
commit;
