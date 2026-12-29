export const num = (n: number) =>
  n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });

export const shortDay = (day: string) =>
  `${day.slice(8, 10)}/${day.slice(5, 7)}`;
