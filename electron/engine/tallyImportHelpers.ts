import * as crypto from 'crypto';
import type { SqliteDatabase } from '../db/types';
import type {
  TallyCompanyProfile,
  TallyParsedInventoryEntry,
  TallyParsedLedger,
  TallyParsedStockItem,
  TallyParsedVoucher
} from '../../src/shared/tallyImportTypes';
import type { PostVoucherStockMovementInput } from './types';
import {
  classifyLedgerFlags,
  findGroupByNameOrAlias,
  inferStandardRootGroupName,
  type GroupRow
} from './tallyGroupResolver';
import { buildEnrichedTallyStockMovement } from './tallyOpeningSyncHelper';

export {
  ensureAccountGroupHierarchy,
  findGroupByNameOrAlias,
  repairUnmappedGroups
} from './tallyGroupResolver';

export function syncSettingsFromTallyProfile(
  db: SqliteDatabase,
  profile?: TallyCompanyProfile,
  fallbackBooksFrom?: string
): void {
  if (!profile) return;
  const gstin = profile.gstin?.trim() || null;
  const stateCode = gstin && /^\d{2}/.test(gstin) ? gstin.slice(0, 2) : null;
  db.prepare(`
    UPDATE settings
    SET company_name = COALESCE(NULLIF(?, ''), company_name),
        trade_name = COALESCE(NULLIF(?, ''), trade_name),
        gstin = COALESCE(NULLIF(?, ''), gstin),
        pan_number = COALESCE(NULLIF(?, ''), pan_number),
        state = COALESCE(NULLIF(?, ''), state), state_code = COALESCE(NULLIF(?, ''), state_code),
        pincode = COALESCE(NULLIF(?, ''), pincode), address = COALESCE(NULLIF(?, ''), address),
        phone = COALESCE(NULLIF(?, ''), phone),
        email = COALESCE(NULLIF(?, ''), email),
        books_beginning_from = COALESCE(NULLIF(?, ''), books_beginning_from),
        updated_at = CURRENT_TIMESTAMP
    WHERE id = 'current'
  `).run(
    profile.name?.trim() || '',
    profile.mailingName?.trim() || '',
    gstin || '',
    profile.pan?.trim() || '',
    profile.state?.trim() || '', stateCode || '', profile.pincode?.trim() || '', profile.address?.trim() || '',
    profile.phone?.trim() || '',
    profile.email?.trim() || '',
    profile.booksFrom || fallbackBooksFrom || ''
  );
}

export function ensureUnit(
  db: SqliteDatabase,
  symbol: string,
  formalName?: string,
  decimalPlaces = 2
): { id: string; created: boolean } {
  const cleanSymbol = (symbol || 'Nos').trim() || 'Nos';
  const existing = db
    .prepare('SELECT id FROM units WHERE LOWER(symbol) = LOWER(?)')
    .get(cleanSymbol) as { id: string } | undefined;
  if (existing) return { id: existing.id, created: false };

  const id = `unit_${crypto.randomUUID().slice(0, 12)}`;
  db.prepare(`
    INSERT INTO units (id, name, symbol, formal_name, decimal_places)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, formalName?.trim() || cleanSymbol, cleanSymbol, formalName?.trim() || cleanSymbol, decimalPlaces);
  return { id, created: true };
}

export function ensureStockGroup(db: SqliteDatabase, name: string): { id: string; created: boolean } {
  const clean = name.trim();
  const existing = db
    .prepare('SELECT id FROM stock_groups WHERE LOWER(name) = LOWER(?)')
    .get(clean) as { id: string } | undefined;
  if (existing) return { id: existing.id, created: false };
  const id = `sgrp_${crypto.randomUUID().slice(0, 12)}`;
  db.prepare('INSERT INTO stock_groups (id, name, parent_group_id) VALUES (?, ?, NULL)').run(id, clean);
  return { id, created: true };
}

export function ensureGodown(db: SqliteDatabase, name: string): { id: string; created: boolean } {
  const clean = name.trim();
  const existing = db
    .prepare('SELECT id FROM godowns WHERE LOWER(name) = LOWER(?)')
    .get(clean) as { id: string } | undefined;
  if (existing) return { id: existing.id, created: false };
  const id = `gd_${crypto.randomUUID().slice(0, 12)}`;
  db.prepare('INSERT INTO godowns (id, name, is_default) VALUES (?, ?, 0)').run(id, clean);
  return { id, created: true };
}

export function upsertParsedLedger(
  db: SqliteDatabase,
  ledger: TallyParsedLedger,
  openingFyId: string | null,
  groupOverrides?: Record<string, string>
): { id: string; created: boolean; updated: boolean } {
  const cleanName = ledger.name.trim();
  const existing = db
    .prepare('SELECT id, is_reserved FROM ledgers WHERE LOWER(name) = LOWER(?)')
    .get(cleanName) as { id: string; is_reserved: number } | undefined;

  const targetParent = groupOverrides?.[ledger.parent] || ledger.parent;
  const inferredRoot = inferStandardRootGroupName(targetParent);
  const groupRow =
    findGroupByNameOrAlias(db, targetParent) ||
    findGroupByNameOrAlias(db, inferredRoot) ||
    findGroupByNameOrAlias(db, 'Suspense A/c') ||
    (db.prepare('SELECT * FROM account_groups LIMIT 1').get() as GroupRow);

  const { isBankOrCash, isTaxLedger } = classifyLedgerFlags(db, groupRow.id);
  const gstin = ledger.gstin?.trim() || null;
  const stateCode = gstin && /^\d{2}/.test(gstin) ? gstin.slice(0, 2) : null;
  const opPaise = Math.max(0, Math.round(ledger.openingBalancePaise || 0));
  const opType = ledger.openingBalanceType === 'Cr' ? 'Cr' : 'Dr';
  const nameRateMatch = cleanName.match(/@\s*(\d+(?:\.\d+)?)\s*%/);
  const resolvedRateBp = isTaxLedger
    ? (ledger.rateBp && ledger.rateBp > 0 ? Math.round(ledger.rateBp) : nameRateMatch ? Math.round(Number(nameRateMatch[1]) * 100) : null)
    : null;
  const resolvedTaxPct = resolvedRateBp ? resolvedRateBp / 100 : null;

  if (existing) {
    db.prepare(`
      UPDATE ledgers SET
        group_id = CASE WHEN is_reserved = 0 THEN ? ELSE group_id END,
        is_bank_or_cash = ?, is_tax_ledger = ?,
        rate_bp = COALESCE(?, rate_bp), tax_rate_percent = COALESCE(?, tax_rate_percent),
        opening_balance_paise = ?, opening_balance_type = ?,
        gstin = COALESCE(?, gstin), state = COALESCE(?, state), state_code = COALESCE(?, state_code),
        city = COALESCE(?, city), pincode = COALESCE(?, pincode), pan = COALESCE(?, pan), address = COALESCE(?, address), phone = COALESCE(?, phone),
        email = COALESCE(?, email), updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      groupRow.id, isBankOrCash, isTaxLedger, resolvedRateBp, resolvedTaxPct, opPaise, opType, gstin, ledger.state || null, stateCode,
      ledger.city || null, ledger.pincode || null, ledger.pan || null, ledger.address || null, ledger.phone || null, ledger.email || null, existing.id
    );
    if (openingFyId && opPaise > 0) {
      db.prepare('INSERT INTO ledger_fy_opening (ledger_id, fy_id, amount_paise, dr_cr) VALUES (?, ?, ?, ?) ON CONFLICT(ledger_id, fy_id) DO UPDATE SET amount_paise = excluded.amount_paise, dr_cr = excluded.dr_cr').run(existing.id, openingFyId, opPaise, opType);
    }
    return { id: existing.id, created: false, updated: true };
  }

  const id = `led_${crypto.randomUUID().slice(0, 12)}`;
  db.prepare(`
    INSERT INTO ledgers (
      id, name, alias, group_id, opening_balance_paise, opening_balance_type,
      is_bank_or_cash, is_tax_ledger, rate_bp, tax_rate_percent, gstin, state, state_code, city, pincode, pan, address, phone, email, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `).run(
    id, cleanName, ledger.alias?.trim() || null, groupRow.id, opPaise, opType,
    isBankOrCash, isTaxLedger, resolvedRateBp, resolvedTaxPct, gstin, ledger.state || null, stateCode,
    ledger.city || null, ledger.pincode || null, ledger.pan || null, ledger.address || null, ledger.phone || null, ledger.email || null
  );

  if (openingFyId && opPaise > 0) {
    db.prepare(`
      INSERT INTO ledger_fy_opening (ledger_id, fy_id, amount_paise, dr_cr)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(ledger_id, fy_id) DO UPDATE SET amount_paise = excluded.amount_paise, dr_cr = excluded.dr_cr
    `).run(id, openingFyId, opPaise, opType);
  }
  return { id, created: true, updated: false };
}

export function upsertParsedStockItem(
  db: SqliteDatabase,
  item: TallyParsedStockItem,
  defaultUnitId: string
): { id: string; created: boolean; gstRatePercent: number } {
  const cleanName = item.name.trim();
  const existing = db
    .prepare('SELECT id, gst_rate_percent FROM stock_items WHERE LOWER(name) = LOWER(?)')
    .get(cleanName) as { id: string; gst_rate_percent?: number } | undefined;
  if (existing) {
    const rate = (existing.gst_rate_percent || 0) > 0 ? existing.gst_rate_percent! : Math.round(item.gstRatePercent || 0);
    if ((existing.gst_rate_percent || 0) === 0 && rate > 0) db.prepare('UPDATE stock_items SET gst_rate_percent = ? WHERE id = ?').run(rate, existing.id);
    if (item.valuationMethod) db.prepare("UPDATE stock_items SET valuation_method = ? WHERE id = ? AND COALESCE(valuation_method, '') = ''").run(item.valuationMethod, existing.id);
    if ((item.openingQtyMilli || 0) !== 0 || (item.openingValuePaise || 0) !== 0) {
      db.prepare('UPDATE stock_items SET opening_qty_milli = CASE WHEN opening_qty_milli = 0 THEN ? ELSE opening_qty_milli END, opening_rate_paise = CASE WHEN opening_rate_paise = 0 THEN ? ELSE opening_rate_paise END, opening_value_paise = CASE WHEN opening_value_paise = 0 THEN ? ELSE opening_value_paise END WHERE id = ?').run(Math.round(item.openingQtyMilli || 0), Math.round(item.openingRatePaise || 0), Math.round(item.openingValuePaise || 0), existing.id);
    }
    return { id: existing.id, created: false, gstRatePercent: rate };
  }
  const unitId = item.unitSymbol ? ensureUnit(db, item.unitSymbol).id : defaultUnitId;
  const stockGroupId = item.parentGroup ? ensureStockGroup(db, item.parentGroup).id : null;
  const id = `itm_${crypto.randomUUID().slice(0, 12)}`;
  const gstRatePercent = Math.round(item.gstRatePercent || 0);
  db.prepare(`INSERT INTO stock_items (id, name, alias, stock_group_id, unit_id, hsn_code, gst_rate_percent, valuation_method, opening_qty_milli, opening_rate_paise, opening_value_paise, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`).run(
    id, cleanName, item.alias?.trim() || null, stockGroupId, unitId, item.hsnCode || '9999', gstRatePercent, item.valuationMethod || 'WEIGHTED_AVG',
    Math.round(item.openingQtyMilli || 0), Math.round(item.openingRatePaise || 0), Math.round(item.openingValuePaise || 0)
  );
  return { id, created: true, gstRatePercent };
}

export function normalizeTallyVoucherType(rawType: string): string {
  const lower = (rawType || '').trim().toLowerCase();
  if (lower.includes('sales order')) return 'Sales Order';
  if (lower.includes('purchase order')) return 'Purchase Order';
  if (lower.includes('sales return')) return 'Sales Return';
  if (lower.includes('purchase return')) return 'Purchase Return';
  if (lower.includes('credit note')) return 'Credit Note';
  if (lower.includes('debit note')) return 'Debit Note';
  if (lower.includes('delivery note') || lower.includes('challan')) return 'Delivery Note';
  if (lower.includes('receipt note')) return 'Receipt Note';
  if (lower.includes('stock journal')) return 'Stock Journal';
  if (lower.includes('physical stock')) return 'Physical Stock';
  if (lower.includes('sales') || lower.includes('tax invoice')) return 'Sales';
  if (lower.includes('purchase')) return 'Purchase';
  if (lower.includes('receipt')) return 'Receipt';
  if (lower.includes('payment')) return 'Payment';
  if (lower.includes('contra')) return 'Contra';
  if (lower.includes('memorandum')) return 'Memorandum';
  return 'Journal';
}

export function buildStockMovementsFromTally(
  db: SqliteDatabase,
  voucher: TallyParsedVoucher,
  normalizedType: string,
  defaultUnitId: string,
  onNewItem: () => void,
  onNewGodown: () => void
): PostVoucherStockMovementInput[] {
  const isOut = ['Sales', 'Purchase Return', 'Debit Note', 'Delivery Note', 'Delivery Challan', 'Material Out'].includes(normalizedType);
  const movementType: 'IN' | 'OUT' = isOut ? 'OUT' : 'IN';

  return (voucher.inventoryEntries || [])
    .filter((entry: TallyParsedInventoryEntry) => entry.itemName && entry.qtyMilli > 0)
    .map((entry: TallyParsedInventoryEntry) => {
      const itemRes = upsertParsedStockItem(
        db,
        {
          name: entry.itemName,
          unitSymbol: entry.unitSymbol || 'Nos',
          hsnCode: '9999',
          gstRatePercent: entry.gstRatePercent || 0,
          openingQtyMilli: 0,
          openingRatePaise: 0,
          openingValuePaise: 0
        },
        defaultUnitId
      );
      if (itemRes.created) onNewItem();

      let godownId: string | undefined;
      if (entry.godownName) {
        const gdRes = ensureGodown(db, entry.godownName);
        if (gdRes.created) onNewGodown();
        godownId = gdRes.id;
      }

      return buildEnrichedTallyStockMovement({
        itemId: itemRes.id, godownId, movementType: entry.movementType || movementType, entry,
        masterGstRatePercent: itemRes.gstRatePercent || 0,
        isInterState: Boolean(voucher.isInterState)
      });
    });
}

export function insertCancelledZeroVoucher(
  db: SqliteDatabase,
  v: TallyParsedVoucher,
  normalizedType: string,
  partyLedgerId?: string
): void {
  const typeId = `vtype_${normalizedType.toLowerCase().replace(/\s+/g, '_')}`;
  const existingType = db
    .prepare('SELECT id FROM voucher_types WHERE id = ? OR name = ?')
    .get(typeId, normalizedType) as { id: string } | undefined;
  const resolvedTypeId = existingType?.id || typeId;
  if (!existingType) {
    db.prepare(`
      INSERT INTO voucher_types (id, name, category, numbering_method, next_number, is_default)
      VALUES (?, ?, 'Journal', 'Manual', 1, 0)
    `).run(resolvedTypeId, normalizedType);
  }
  const id = `vch_${crypto.randomUUID()}`;
  db.prepare(`
    INSERT INTO vouchers (
      id, voucher_type_id, voucher_type, voucher_number, date,
      reference_no, party_ledger_id, is_interstate, narration,
      total_paise, is_cancelled, cancelled_at, cancelled_reason
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, CURRENT_TIMESTAMP, 'Imported cancelled from Tally')
  `).run(
    id, resolvedTypeId, normalizedType, v.voucherNumber || id.slice(0, 12), v.date,
    v.referenceNo || null, partyLedgerId || null, v.isInterState ? 1 : 0,
    v.narration || 'Cancelled voucher', Math.round(v.totalAmountPaise || 0)
  );
}
