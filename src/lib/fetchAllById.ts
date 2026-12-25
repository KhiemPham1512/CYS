const PAGE = 1000;
const BEFORE_FIRST_ID = "00000000-0000-0000-0000-000000000000";

export async function fetchAllById<T extends { id: string }>(
  loadPage: (
    afterId: string,
    limit: number
  ) => PromiseLike<{ data: T[] | null; error: Error | null }>
): Promise<T[]> {
  const all: T[] = [];
  for (let after = BEFORE_FIRST_ID; ;) {
    const { data, error } = await loadPage(after, PAGE);
    if (error) throw error;
    const rows = data ?? [];
    all.push(...rows);
    if (rows.length < PAGE) return all;
    after = rows[rows.length - 1].id;
  }
}
