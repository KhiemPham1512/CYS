import { Directory, File, Paths } from "expo-file-system";

// Sổ kho lưu trên máy (app): mỗi Chi nhánh một file trong thư mục cache riêng của app. Bản web: ledgerStore.web.ts.
// Lỗi đọc/ghi bỏ qua: sổ tải lại từ mạng như cũ.
const dir = () => new Directory(Paths.cache, "ledger");
const fileOf = (branchId: string) => new File(dir(), `${branchId}.json`);

export async function readLedgerText(branchId: string): Promise<string | null> {
  try {
    const file = fileOf(branchId);
    return file.exists ? await file.text() : null;
  } catch {
    return null;
  }
}

export async function writeLedgerText(
  branchId: string,
  text: string
): Promise<void> {
  try {
    dir().create({ idempotent: true, intermediates: true });
    const file = fileOf(branchId);
    if (!file.exists) file.create();
    await file.write(text);
  } catch {}
}

export async function clearLedgers(): Promise<void> {
  try {
    const d = dir();
    if (d.exists) d.delete();
  } catch {}
}
