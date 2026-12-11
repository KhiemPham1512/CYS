-- Món cũ có chữ Trung chỉ trong cột "in trên tờ" (sheet.zh, sheet.unit_zh) nên Danh mục không hiện.
-- Chép sang name_zh / unit_zh (chỉ ô đang trống); từ nay ảnh xuất đọc name_zh / unit_zh trước.
-- unit_zh chỉ chép khi tờ không ghi đơn vị riêng (sheet.unit), vì sheet.unit_zh đi theo đơn vị trên tờ.
-- Tắt Nhật ký trong lúc chép: đây là chuyển dữ liệu, không phải ai sửa món.
begin;
alter table public.items disable trigger audit_items;

update public.items
set name_zh = sheet ->> 'zh'
where name_zh is null and coalesce(sheet ->> 'zh', '') <> '';

update public.items
set unit_zh = sheet ->> 'unit_zh'
where unit_zh is null
  and coalesce(sheet ->> 'unit_zh', '') <> ''
  and coalesce(sheet ->> 'unit', unit) = unit;

alter table public.items enable trigger audit_items;
commit;
