import type { SqliteDatabase } from '../db/types';
import type {
  TallyImportOptions,
  TallyImportSummary,
  TallyParsedBundle,
  TallyParsedGroup
} from '../../src/shared/tallyImportTypes';
import { ensureFinancialYearForDate, getFyForIsoDate } from './fyHelper';
import { postVoucher } from './postVoucher';
import {
  buildStockMovementsFromTally,
  ensureAccountGroupHierarchy,
  ensureGodown,
  ensureStockGroup,
  ensureUnit,
  insertCancelledZeroVoucher,
  normalizeTallyVoucherType,
  repairUnmappedGroups,
  syncSettingsFromTallyProfile,
  upsertParsedLedger,
  upsertParsedStockItem
} from './tallyImportHelpers';
import {
  buildTallyVoucherBillReferences,
  normalizeTallyLedgerKey,
  reconcileStockInHandOpening,
  syncLedgerOpeningBillRefs,
  syncStockItemGodownOpenings
} from './tallyOpeningSyncHelper';
import {
  finalizeTallyImportStatsAndAudit,
  findExistingTallyVoucher,
  resolveTallyVoucherAction
} from './tallyGuidUpsertHelper';

export function executeTallyBundleImport(
  db: SqliteDatabase,
  bundle: TallyParsedBundle,
  options: TallyImportOptions,
  performedBy = 'User'
): TallyImportSummary {
  const summary: TallyImportSummary = {
    success: true,
    groupsCreated: 0,
    unitsCreated: 0,
    stockGroupsCreated: 0,
    godownsCreated: 0,
    stockItemsImported: 0,
    ledgersImported: 0,
    updatedLedgers: 0,
    vouchersImported: 0,
    vouchersSkippedDuplicate: 0,
    vouchersSkippedUnbalanced: 0,
    detectedYears: [],
    warnings: [...(bundle.warnings || [])]
  };

  const selectedFySet =
    options.selectedFyIds && options.selectedFyIds.length > 0
      ? new Set(options.selectedFyIds)
      : null;

  const openingIso =
    options.openingFyStartDate && /^\d{4}-\d{2}-\d{2}$/.test(options.openingFyStartDate)
      ? options.openingFyStartDate
      : bundle.earliestVoucherDate
        ? getFyForIsoDate(bundle.earliestVoucherDate).startDate
        : null;

  const runImport = db.transaction(() => {
    const openingFyRow = openingIso ? ensureFinancialYearForDate(db, openingIso) : null;

    if (openingFyRow) {
      const settings = db
        .prepare('SELECT financial_year_start, books_beginning_from FROM settings WHERE id = ?')
        .get('current') as { financial_year_start: string; books_beginning_from: string } | undefined;
      if (settings) {
        const nextBooksFrom =
          settings.books_beginning_from && settings.books_beginning_from < openingFyRow.startDate
            ? settings.books_beginning_from
            : openingFyRow.startDate;
        db.prepare('UPDATE settings SET books_beginning_from = ? WHERE id = ?').run(nextBooksFrom, 'current');
      }
    }

    if (options.updateCompanyProfile) {
      syncSettingsFromTallyProfile(db, bundle.companyProfile, bundle.booksFrom || openingIso || undefined);
    }

    const groupMap = new Map<string, TallyParsedGroup>();
    for (const g of bundle.groups || []) {
      if (g.name.trim()) groupMap.set(g.name.trim().toLowerCase(), g);
    }
    for (const g of bundle.groups || []) {
      if (ensureAccountGroupHierarchy(db, g, groupMap, new Set(), options.groupOverrides).created) {
        summary.groupsCreated++;
      }
    }
    repairUnmappedGroups(db);

    const defaultUnitId = ensureUnit(db, 'Nos', 'Numbers', 0).id;
    for (const u of bundle.units || []) {
      if (ensureUnit(db, u.symbol, u.formalName, u.decimalPlaces).created) {
        summary.unitsCreated++;
      }
    }

    for (const sg of bundle.stockGroups || []) {
      if (sg.name.trim() && ensureStockGroup(db, sg.name).created) {
        summary.stockGroupsCreated++;
      }
    }

    for (const gd of bundle.godowns || []) {
      if (gd.name.trim() && ensureGodown(db, gd.name).created) {
        summary.godownsCreated++;
      }
    }

    const ledgerIdMap = new Map<string, string>();
    for (const row of db.prepare('SELECT id, name FROM ledgers WHERE is_active = 1').all() as Array<{ id: string; name: string }>) {
      const k = normalizeTallyLedgerKey(row.name);
      if (k && !ledgerIdMap.has(k)) ledgerIdMap.set(k, row.id);
    }
    for (const l of bundle.ledgers || []) {
      const cleanName = l.name.replace(/&#0*4;/gi, '').replace(/\s+/g, ' ').trim();
      if (!cleanName) continue;
      const res = upsertParsedLedger(db, { ...l, name: cleanName }, openingFyRow?.id || null, options.groupOverrides);
      ledgerIdMap.set(normalizeTallyLedgerKey(cleanName), res.id);
      syncLedgerOpeningBillRefs(db, res.id, l.openingBillRefs);
      if (res.created) summary.ledgersImported++;
      else if (res.updated) summary.updatedLedgers = (summary.updatedLedgers || 0) + 1;
    }

    for (const item of bundle.stockItems || []) {
      if (!item.name.trim()) continue;
      const itemRes = upsertParsedStockItem(db, item, defaultUnitId);
      if (itemRes.created) {
        summary.stockItemsImported++;
      }
      summary.godownsCreated += syncStockItemGodownOpenings(db, itemRes.id, item.godownOpenings);
    }

    if (
      reconcileStockInHandOpening(
        db,
        bundle.stockItems || [],
        bundle.ledgers || [],
        openingFyRow?.id || null,
        options.groupOverrides,
        ledgerIdMap
      )
    ) {
      summary.ledgersImported++;
    }

    const orderedVouchers = options.mastersOnly ? [] : [...(bundle.vouchers || [])].sort((a, b) => a.date.localeCompare(b.date));
    const ledgerFindStmt = db.prepare('SELECT id FROM ledgers WHERE LOWER(name) = LOWER(?) LIMIT 1');

    const resolveLedgerId = (name: string): string | null => {
      const key = normalizeTallyLedgerKey(name);
      if (!key) return null;
      const cached = ledgerIdMap.get(key);
      if (cached) return cached;
      const cleanName = name.replace(/&#0*4;/gi, '').replace(/\s+/g, ' ').trim();
      const found = ledgerFindStmt.get(cleanName) as { id: string } | undefined;
      if (found) {
        ledgerIdMap.set(key, found.id);
        return found.id;
      }
      if (!options.autoCreateMissingLedgers) return null;
      const created = upsertParsedLedger(
        db,
        {
          name: cleanName,
          parent: 'Suspense A/c',
          openingBalancePaise: 0,
          openingBalanceType: 'Dr'
        },
        null
      );
      ledgerIdMap.set(key, created.id);
      if (created.created) summary.ledgersImported++;
      return created.id;
    };

    for (const v of orderedVouchers) {
      const fy = getFyForIsoDate(v.date);
      if (selectedFySet && !selectedFySet.has(fy.id)) continue;

      const normalizedType = normalizeTallyVoucherType(v.voucherType);
      const existingVoucher = findExistingTallyVoucher(db, {
        guid: v.guid,
        voucherType: normalizedType,
        voucherNumber: v.voucherNumber,
        date: v.date
      });
      const totalDr = (v.entries || []).filter((e) => e.ledgerName.trim() && e.amountPaise > 0 && e.type === 'Dr').reduce((s, e) => s + e.amountPaise, 0);
      const vAction = resolveTallyVoucherAction(
        existingVoucher,
        totalDr,
        v.date,
        v.voucherNumber,
        options.skipDuplicateVouchers
      );
      if (vAction === 'skip') {
        summary.vouchersSkippedDuplicate++;
        continue;
      }

      const partyLedgerId = v.partyLedgerName ? resolveLedgerId(v.partyLedgerName) || undefined : undefined;
      const validEntries = (v.entries || []).filter((e) => e.ledgerName.trim() && e.amountPaise > 0);
      const totalCr = validEntries.filter((e) => e.type === 'Cr').reduce((s, e) => s + e.amountPaise, 0);

      if (v.isCancelled && validEntries.length === 0) {
        ensureFinancialYearForDate(db, v.date);
        insertCancelledZeroVoucher(db, v, normalizedType, partyLedgerId);
        summary.vouchersImported++;
        continue;
      }

      const isInventoryOnly =
        ['Stock Journal', 'Physical Stock', 'Delivery Note', 'Receipt Note', 'Material In', 'Material Out'].includes(normalizedType) &&
        validEntries.length === 0 &&
        (v.inventoryEntries || []).length > 0;

      if (!isInventoryOnly && (validEntries.length < 2 || totalDr !== totalCr)) {
        summary.vouchersSkippedUnbalanced++;
        summary.warnings.push(
          `Skipped ${normalizedType} #${v.voucherNumber || '?'} (${v.date}): Debit ${totalDr} != Credit ${totalCr}`
        );
        continue;
      }

      const resolvedEntries = [];
      let missingLedger = false;
      for (const e of validEntries) {
        const lid = resolveLedgerId(e.ledgerName);
        if (!lid) {
          missingLedger = true;
          summary.warnings.push(`Skipped ${normalizedType} #${v.voucherNumber}: missing ledger "${e.ledgerName}"`);
          break;
        }
        resolvedEntries.push({ ledgerId: lid, type: e.type, amountPaise: Math.round(e.amountPaise) });
      }
      if (missingLedger) {
        summary.vouchersSkippedUnbalanced++;
        continue;
      }

      ensureFinancialYearForDate(db, v.date);
      const stockMovements = buildStockMovementsFromTally(
        db,
        v,
        normalizedType,
        defaultUnitId,
        () => { summary.stockItemsImported++; },
        () => { summary.godownsCreated++; }
      );

      const invTotalPaise = stockMovements.reduce((s, m) => s + Math.round(m.amountPaise || 0), 0);
      const billReferences = buildTallyVoucherBillReferences(validEntries, resolveLedgerId);
      const postRes = postVoucher(db, {
        id: vAction === 'update' ? existingVoucher?.id : undefined,
        voucherTypeId: `vtype_${normalizedType.toLowerCase().replace(/\s+/g, '_')}`,
        voucherType: normalizedType,
        voucherNumber: v.voucherNumber || undefined,
        preserveRequestedNumber: Boolean(v.voucherNumber),
        date: v.date, referenceNo: v.referenceNo, partyLedgerId, isInterState: v.isInterState, narration: v.narration,
        subtotalPaise: v.subtotalPaise, cgstPaise: v.cgstPaise, sgstPaise: v.sgstPaise,
        igstPaise: v.igstPaise, roundOffPaise: v.roundOffPaise, totalPaise: isInventoryOnly ? invTotalPaise : totalDr,
        isOptional: Boolean(v.isOptional),
        entries: resolvedEntries,
        billReferences: billReferences.length > 0 ? billReferences : undefined,
        stockMovements: stockMovements.length > 0 ? stockMovements : undefined,
        performedBy
      });
      if (!postRes.success || !postRes.voucherId) {
        throw new Error(postRes.error || `Failed importing voucher ${normalizedType} #${v.voucherNumber}`);
      }
      if (v.guid?.trim()) {
        db.prepare('UPDATE vouchers SET external_guid = ? WHERE id = ?').run(v.guid.trim(), postRes.voucherId);
      }
      if (v.isCancelled) {
        db.prepare(
          "UPDATE vouchers SET is_cancelled = 1, cancelled_at = CURRENT_TIMESTAMP, cancelled_reason = 'Imported cancelled from Tally' WHERE id = ?"
        ).run(postRes.voucherId);
      }
      if (vAction === 'update') summary.vouchersUpdated = (summary.vouchersUpdated || 0) + 1;
      else summary.vouchersImported++;
    }

    finalizeTallyImportStatsAndAudit({
      db,
      summary,
      orderedVouchers,
      openingIso,
      options,
      performedBy
    });
  });

  runImport();
  return summary;
}
