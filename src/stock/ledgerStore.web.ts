// Sổ kho lưu trên máy (web): IndexedDB theo origin; localStorage chỉ ~5 MB nên không dùng. Bản app: ledgerStore.ts.
// Lỗi (trình duyệt chặn IndexedDB, chế độ riêng tư…) bỏ qua: sổ tải lại từ mạng như cũ.
const DB = "cys-ledger";
const STORE = "ledger";

function run<T>(
  mode: IDBTransactionMode,
  op: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T | undefined> {
  return new Promise((resolve) => {
    try {
      const open = indexedDB.open(DB, 1);
      open.onupgradeneeded = () => open.result.createObjectStore(STORE);
      open.onerror = () => resolve(undefined);
      open.onsuccess = () => {
        const db = open.result;
        try {
          const req = op(db.transaction(STORE, mode).objectStore(STORE));
          req.onsuccess = () => (db.close(), resolve(req.result));
          req.onerror = () => (db.close(), resolve(undefined));
        } catch {
          db.close();
          resolve(undefined);
        }
      };
    } catch {
      resolve(undefined);
    }
  });
}

export async function readLedgerText(branchId: string): Promise<string | null> {
  const text = await run("readonly", (s) => s.get(branchId));
  return typeof text === "string" ? text : null;
}

export async function writeLedgerText(
  branchId: string,
  text: string
): Promise<void> {
  await run("readwrite", (s) => s.put(text, branchId));
}

export async function clearLedgers(): Promise<void> {
  await run("readwrite", (s) => s.clear());
}
