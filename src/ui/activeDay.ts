// Ngày đang mở: ngày đã chọn nếu còn trong danh sách, không thì ngày cũ nhất (newest: mới nhất). days đã xếp cũ trước.
export const activeDayOf = (
  days: string[],
  picked: string | null,
  newest = false
): string | undefined =>
  picked && days.includes(picked) ? picked : days[newest ? days.length - 1 : 0];
