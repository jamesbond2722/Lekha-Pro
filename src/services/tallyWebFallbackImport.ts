import { saveTextFileWithPicker } from '../utils/fileSaveHelper';
import type { Company, Ledger, StockItem, Voucher } from '../types';
import type { TallyParsedBundle } from '../shared/tallyImportTypes';
import { exportToCsv, exportToTallyXml } from './tallyXml';
import { generateId } from '../utils/formatters';

export function downloadXmlExport(
  company: Company,
  ledgers: Ledger[],
  vouchers: Voucher[],
  stockItems: StockItem[],
  scope: 'all' | 'period' | 'masters',
  effectiveFrom: string,
  effectiveTo: string
): void {
  const xml = exportToTallyXml(company, ledgers, vouchers, stockItems, {
    scope,
    fromDate: effectiveFrom,
    toDate: effectiveTo
  });
  const suffix = scope === 'period' ? `_${effectiveFrom}_to_${effectiveTo}` : `_${scope}`;
  void saveTextFileWithPicker({
    suggestedFileName: `${company.name.replace(/\s+/g, '_')}_Migration${suffix}.xml`,
    content: xml,
    category: 'migration',
    mimeType: 'application/xml;charset=utf-8',
    title: 'Save Legacy Migration XML',
    filters: [{ name: 'XML Files (*.xml)', extensions: ['xml'] }],
  });
}

export function downloadCsvExport(
  company: Company,
  ledgers: Ledger[],
  vouchers: Voucher[],
  scope: 'all' | 'period' | 'masters',
  effectiveFrom: string,
  effectiveTo: string
): void {
  const scoped =
    scope === 'masters'
      ? []
      : scope === 'period' && effectiveFrom && effectiveTo
        ? vouchers.filter((v) => v.date >= effectiveFrom && v.date <= effectiveTo)
        : vouchers;
  const ledgerNameMap = new Map(ledgers.map((l) => [l.id, l.name]));
  const rows = scoped.map((v) => [
    v.date,
    v.voucherType,
    v.voucherNumber,
    v.entries[0] ? ledgerNameMap.get(v.entries[0].ledgerId) || v.entries[0].ledgerName : '',
    (v.totalAmountPaise / 100).toFixed(2),
    v.narration || ''
  ]);
  exportToCsv(
    `${company.name.replace(/\s+/g, '_')}_DayBook.csv`,
    ['Date', 'Voucher Type', 'Voucher Number', 'Primary Account', 'Amount (INR)', 'Narration'],
    rows
  );
}

export async function runTallyWebFallbackImport(params: {
  bundle: TallyParsedBundle;
  companyId: string;
  existingLedgers: Ledger[];
  saveLedger: (ledger: Ledger) => Promise<void>;
  saveVoucher: (vch: Voucher) => Promise<void>;
}): Promise<{ importedLedgers: number; importedVouchers: number }> {
  let importedLedgers = 0;
  let importedVouchers = 0;
  const ledgerLookup = new Map(params.existingLedgers.map((l) => [l.name.trim().toLowerCase(), l.id]));
  const nowIso = new Date().toISOString();

  for (const l of params.bundle.ledgers) {
    if (!ledgerLookup.has(l.name.trim().toLowerCase())) {
      const newId = generateId();
      await params.saveLedger({
        id: newId,
        companyId: params.companyId,
        name: l.name,
        groupId: 'grp-sundry-debtors',
        openingBalancePaise: l.openingBalancePaise,
        openingBalanceType: l.openingBalanceType,
        gstin: l.gstin,
        state: l.state
      });
      ledgerLookup.set(l.name.trim().toLowerCase(), newId);
      importedLedgers++;
    }
  }

  for (const v of params.bundle.vouchers) {
    const totalDr = v.entries.filter((x) => x.type === 'Dr').reduce((s, x) => s + x.amountPaise, 0);
    const totalCr = v.entries.filter((x) => x.type === 'Cr').reduce((s, x) => s + x.amountPaise, 0);
    if (v.entries.length < 2 || totalDr !== totalCr) continue;
    await params.saveVoucher({
      id: generateId(),
      companyId: params.companyId,
      voucherNumber: v.voucherNumber || `IMP-${importedVouchers + 1}`,
      voucherType: (v.voucherType as Voucher['voucherType']) || 'Journal',
      date: v.date,
      isInterState: v.isInterState,
      narration: v.narration,
      isCancelled: v.isCancelled,
      subtotalPaise: totalDr,
      cgstTotalPaise: 0,
      sgstTotalPaise: 0,
      igstTotalPaise: 0,
      roundOffPaise: 0,
      totalAmountPaise: totalDr,
      createdAt: nowIso,
      updatedAt: nowIso,
      entries: v.entries.map((entry) => ({
        id: generateId(),
        ledgerId: ledgerLookup.get(entry.ledgerName.trim().toLowerCase()) || 'suspense',
        ledgerName: entry.ledgerName,
        type: entry.type,
        amountPaise: entry.amountPaise
      }))
    });
    importedVouchers++;
  }

  return { importedLedgers, importedVouchers };
}
