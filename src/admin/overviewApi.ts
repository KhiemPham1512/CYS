import { loadCatalog, subscribeCatalog } from "../catalog/api";
import { loadOwedLedger, subscribeReceiving } from "../orders/receivingApi";
import {
  loadMemberNames,
  loadMovements,
  subscribeMovements,
} from "../stock/api";
import { loadInUse, subscribeInUse } from "../stock/inUseApi";
import type { BranchStock } from "./overview";

export type OverviewData = BranchStock & { names: Map<string, string> };

export async function loadOverview(branchId: string): Promise<OverviewData> {
  const [catalog, movements, inUse, ledger, names] = await Promise.all([
    loadCatalog(branchId),
    loadMovements(branchId),
    loadInUse(branchId),
    loadOwedLedger(branchId),
    loadMemberNames(branchId),
  ]);
  return {
    items: catalog.items,
    movements,
    inUse,
    owed: ledger.owed,
    receiptNotes: new Map(ledger.receipts.map((r) => [r.id, r.note])),
    names,
  };
}

export function subscribeOverview(
  branchId: string,
  onChange: () => void
): () => void {
  const stops = [
    subscribeMovements(branchId, onChange),
    subscribeReceiving(branchId, onChange),
    subscribeInUse(branchId, onChange),
    subscribeCatalog(branchId, onChange),
  ];
  return () => stops.forEach((stop) => stop());
}
