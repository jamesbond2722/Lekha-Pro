import * as crypto from 'crypto';
import type { SqliteDatabase } from '../db/types';
import { ensureFinancialYearForDate, getFyForIsoDate } from './fyHelper';

/** Normalizes Tally ledger names across masters & voucher entries (strips &#4;, control chars, extra whitespace). */
export function normalizeTallyLedgerKey(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/&#0*4;/gi, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x1F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}
import { ensureGodown, upsertParsedLedger } from './tallyImportHelpers';
import { calculateGst } from '../../src/services/accounting';
import type { PostVoucherStockMovementInput } from './types';
import type {
  TallyParsedGodownOpening,
  TallyParsedInventoryEntry,
  TallyParsedLedger,
  TallyParsedOpeningBillRef,
  TallyParsedStockItem,
  TallyParsedVoucherEntry
} from '../../src/shared/tallyImportTypes';

/**
 * Syncs per-godown stock item opening balances into `item_godown_opening_balances`.
 */
export function syncStockItemGodownOpenings(
  db: SqliteDatabase,
  itemId: string,
  godownOpenings?: TallyParsedGodownOpening[]
): number {
  if (!godownOpenings || godownOpenings.length === 0) return 0;
  let createdGodowns = 0;
  const upsertStmt = db.prepare(`
    INSERT INTO item_godown_opening_balances (
      id, item_id, godown_id, opening_qty_milli, opening_rate_paise, opening_value_paise
    ) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(item_id, godown_id) DO UPDATE SET
      opening_qty_milli = excluded.opening_qty_milli,
      opening_rate_paise = excluded.opening_rate_paise,
      opening_value_paise = excluded.opening_value_paise
  `);
  for (const row of godownOpenings) {
    if (!row.godownName.trim()) continue;
    const gd = ensureGodown(db, row.godownName);
    if (gd.created) createdGodowns += 1;
    upsertStmt.run(
      `gdop_${crypto.randomUUID().slice(0, 12)}`,
      itemId,
      gd.id,
      Math.round(row.openingQtyMilli || 0),
      Math.round(row.openingRatePaise || 0),
      Math.round(row.openingValuePaise || 0)
    );
  }
  return createdGodowns;
}

/**
 * Flattens parsed Tally entry `BILLALLOCATIONS` into `postVoucher` `billReferences`.
 */
export function buildTallyVoucherBillReferences(
  entries: TallyParsedVoucherEntry[],
  resolveLedgerId: (name: string) => string | null
) {
  const out: Array<{
    ledgerId: string;
    refType: 'NewRef' | 'AgstRef' | 'Advance' | 'OnAccount';
    refName: string;
    amountPaise: number;
    type: 'Dr' | 'Cr';
  }> = [];
  for (const e of entries) {
    if (!e.billRefs || e.billRefs.length === 0) continue;
    const ledgerId = resolveLedgerId(e.ledgerName);
    if (!ledgerId) continue;
    for (const ref of e.billRefs) {
      out.push({
        ledgerId,
        refType: ref.refType,
        refName: ref.refName,
        amountPaise: Math.round(ref.amountPaise),
        type: ref.type
      });
    }
  }
  return out;
}

/**
 * When the active company FY has zero vouchers and imported data targets another FY
 * (e.g. KSPCB 2022-23 imported into a blank 2026-27 shell), align company FY bounds.
 */
export function alignActiveCompanyFyAfterImport(
  db: SqliteDatabase,
  targetIsoDate?: string | null
): { fromDate: string; toDate: string } | undefined {
  if (!targetIsoDate) return undefined;
  const targetFy = ensureFinancialYearForDate(db, targetIsoDate);
  const settings = db
    .prepare('SELECT financial_year_start, financial_year_end FROM settings WHERE id = ?')
    .get('current') as { financial_year_start: string; financial_year_end: string } | undefined;
  if (!settings) return { fromDate: targetFy.startDate, toDate: targetFy.endDate };

  const activeCountRow = db
    .prepare('SELECT COUNT(*) as cnt FROM vouchers WHERE is_cancelled = 0 AND date >= ? AND date <= ?')
    .get(settings.financial_year_start, settings.financial_year_end) as { cnt: number };

  if ((activeCountRow?.cnt || 0) === 0 && settings.financial_year_start !== targetFy.startDate) {
    db.prepare(`
      UPDATE settings
      SET financial_year_start = ?, financial_year_end = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = 'current'
    `).run(targetFy.startDate, targetFy.endDate);
  }
  return { fromDate: targetFy.startDate, toDate: targetFy.endDate };
}

/**
 * In Tally Integrated Accounts & Inventory, opening stock value lives on Stock Items rather
 * than a Stock-in-Hand ledger. Sync onto Stock-in-Hand (Opening) when it closes the Cr > Dr gap.
 */
export function reconcileStockInHandOpening(
  db: SqliteDatabase,
  stockItems: TallyParsedStockItem[],
  ledgers: TallyParsedLedger[],
  openingFyId: string | null,
  groupOverrides: Record<string, string> | undefined,
  ledgerIdMap: Map<string, string>
): boolean {
  const stockOpeningTotal = stockItems.reduce((s, i) => s + (i.openingValuePaise || 0), 0);
  const hasStockOpeningLedger = ledgers.some(
    (l) =>
      (/opening stock|stock[- ]in[- ]hand/i.test(l.name) || /stock[- ]in[- ]hand/i.test(l.parent || '')) &&
      l.openingBalancePaise > 0
  );
  if (stockOpeningTotal <= 0 || hasStockOpeningLedger) return false;
  const drOp = ledgers
    .filter((l) => l.openingBalanceType === 'Dr')
    .reduce((s, l) => s + (l.openingBalancePaise || 0), 0);
  const crOp = ledgers
    .filter((l) => l.openingBalanceType === 'Cr')
    .reduce((s, l) => s + (l.openingBalancePaise || 0), 0);
  if (crOp <= drOp) return false;
  const stRes = upsertParsedLedger(
    db,
    {
      name: 'Stock-in-Hand (Opening)',
      parent: 'Stock-in-Hand',
      openingBalancePaise: stockOpeningTotal,
      openingBalanceType: 'Dr'
    },
    openingFyId,
    groupOverrides
  );
  ledgerIdMap.set('stock-in-hand (opening)', stRes.id);
  return stRes.created;
}

export function buildEnrichedTallyStockMovement(opts: {
  itemId: string;
  godownId?: string;
  movementType: 'IN' | 'OUT';
  entry: TallyParsedInventoryEntry;
  masterGstRatePercent: number;
  isInterState: boolean;
}): PostVoucherStockMovementInput {
  const { itemId, godownId, movementType, entry, masterGstRatePercent, isInterState } = opts;
  const amountPaise = Math.round(entry.amountPaise || 0);
  const effectiveGst = entry.gstRatePercent && entry.gstRatePercent > 0 ? entry.gstRatePercent : masterGstRatePercent;
  const gstSplit = calculateGst(amountPaise, effectiveGst, isInterState);
  return {
    itemId,
    godownId,
    movementType,
    qtyMilli: Math.round(entry.qtyMilli),
    ratePaise: Math.round(entry.ratePaise || 0),
    amountPaise,
    gstRatePercent: effectiveGst,
    cgstPaise: gstSplit.cgstPaise,
    sgstPaise: gstSplit.sgstPaise,
    igstPaise: gstSplit.igstPaise,
    totalPaise: gstSplit.grandTotalPaise
  };
}

export function syncLedgerOpeningBillRefs(
  db: SqliteDatabase,
  ledgerId: string,
  refs?: TallyParsedOpeningBillRef[]
): void {
  if (!refs || refs.length === 0) return;
  db.prepare('DELETE FROM ledger_opening_bills WHERE ledger_id = ?').run(ledgerId);
  const stmt = db.prepare(`
    INSERT INTO ledger_opening_bills (id, ledger_id, ref_name, bill_date, due_date, amount_paise, type)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const r of refs) {
    if (!r.refName || r.amountPaise <= 0) continue;
    stmt.run(`lob_${crypto.randomUUID().slice(0, 12)}`, ledgerId, r.refName, r.billDate, r.dueDate ?? null, Math.round(r.amountPaise), r.type);
  }
}

export function repairStockInHandOpeningBalance(db: SqliteDatabase): {
  repaired: boolean;
  amountPaise: number;
  ledgerId?: string;
} {
  return db.transaction(() => {
    const itemsWithoutTop = db.prepare(`
      SELECT si.id,
             COALESCE(SUM(gd.opening_qty_milli), 0) AS gd_qty,
             COALESCE(SUM(gd.opening_value_paise), 0) AS gd_val
      FROM stock_items si
      JOIN item_godown_opening_balances gd ON gd.item_id = si.id
      WHERE si.is_active = 1 AND si.opening_value_paise = 0
      GROUP BY si.id
      HAVING gd_val > 0
    `).all() as Array<{ id: string; gd_qty: number; gd_val: number }>;
    for (const row of itemsWithoutTop) {
      const rate = row.gd_qty > 0 ? Math.round((row.gd_val * 1000) / row.gd_qty) : 0;
      db.prepare('UPDATE stock_items SET opening_qty_milli = ?, opening_rate_paise = ?, opening_value_paise = ? WHERE id = ?')
        .run(row.gd_qty, rate, row.gd_val, row.id);
    }

    const totRow = db.prepare('SELECT COALESCE(SUM(opening_value_paise), 0) AS total FROM stock_items WHERE is_active = 1')
      .get() as { total: number };
    const totalStockValue = Math.round(totRow?.total || 0);
    if (totalStockValue <= 0) return { repaired: false, amountPaise: 0 };

    const fyRow = db.prepare('SELECT id FROM financial_years ORDER BY start_date ASC LIMIT 1')
      .get() as { id: string } | undefined;
    const res = upsertParsedLedger(
      db,
      {
        name: 'Stock-in-Hand (Opening)',
        parent: 'Stock-in-Hand',
        openingBalancePaise: totalStockValue,
        openingBalanceType: 'Dr'
      },
      fyRow?.id || null
    );
    db.prepare(`
      INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by, created_at)
      VALUES (?, 'ledger', ?, 'update', ?, 'User', CURRENT_TIMESTAMP)
    `).run(`audit_${crypto.randomUUID()}`, res.id, JSON.stringify({ event: 'repair_stock_opening', amountPaise: totalStockValue }));
    return { repaired: true, amountPaise: totalStockValue, ledgerId: res.id };
  })();
}
