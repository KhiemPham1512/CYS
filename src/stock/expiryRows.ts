import type { ShelfLifeUnit, Tables } from "../lib/database.types";
import { inUseExpiry, lotExpiry, lotExpiryUnit } from "./expiry";
import type { InUseRow } from "./inUseApi";
import type { Lot } from "./ledger";
import { formatStockQty } from "./qty";

export type ExpiryRow = {
  key: string;
  item: Tables<"items">;
  from: string;
  until: string | null;
  unit: ShelfLifeUnit;
  inUseId?: string;
  label: "Khui" | "NSX" | "Vào kho";
  qty?: string;
  lot?: Lot;
};

export function expiryRows(
  items: Tables<"items">[],
  lotsByItem: Map<string, Lot[]>,
  inUse: InUseRow[]
): { lots: ExpiryRow[]; open: ExpiryRow[] } {
  const itemsById = new Map(items.map((i) => [i.id, i]));
  const lots: ExpiryRow[] = [];
  for (const item of items) {
    if (item.is_hidden) continue;
    for (const lot of lotsByItem.get(item.id) ?? []) {
      const until = lotExpiry(lot, item);
      const from = lot.mfgDate ?? lot.enteredOn;
      if (!until || !from) continue;
      lots.push({
        key: `${item.id}|${from}`,
        item,
        from,
        until,
        unit: lotExpiryUnit(lot, item),
        label: lot.mfgDate ? "NSX" : "Vào kho",
        qty: formatStockQty(item, lot.qty),
        lot,
      });
    }
  }
  const open: ExpiryRow[] = inUse.flatMap((u) => {
    const item = itemsById.get(u.item_id);
    return item
      ? [
          {
            key: u.id,
            item,
            from: u.opened_on,
            until: inUseExpiry(u.opened_on, item),
            unit: item.shelf_life_after_open_unit,
            inUseId: u.id,
            label: "Khui",
          },
        ]
      : [];
  });
  return { lots, open };
}
