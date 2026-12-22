-- Cả liều (cột amount) nặng bao nhiêu gram: game đổi bước Công thức ghi gram sang vá.
-- Quyền đọc/ghi theo policy sẵn có của bảng (người đang hoạt động đọc, Quản trị cấp cao ghi).
alter table public.recipe_toppings
  add column grams numeric check (grams > 0 and grams <= 5000);
