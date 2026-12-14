// Hàng đợi chạy lần lượt: bấm liên tiếp khi lệnh trước chưa xong thì xếp hàng thay vì bị bỏ.
export function serialQueue() {
  let tail: Promise<unknown> = Promise.resolve();
  return <T>(task: () => Promise<T>): Promise<T> => {
    const next = tail.then(task);
    tail = next.catch(() => undefined);
    return next;
  };
}
