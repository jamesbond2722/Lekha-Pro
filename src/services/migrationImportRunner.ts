import { getDbBridge } from './dbBridge';
import { runTallyWebFallbackImport } from './tallyWebFallbackImport';
import type { Company, Ledger, Voucher } from '../types';
import type { TallyImportOptions, TallyImportSummary, TallyParsedBundle } from '../shared/tallyImportTypes';

export interface ConfirmMigrationParams {
  parsedBundle: TallyParsedBundle;
  importOptions: TallyImportOptions;
  mastersOnly: boolean;
  activeCompany?: Company | null;
  ledgers: Ledger[];
  refreshData: () => Promise<void>;
  setPeriod?: (from: string, to: string) => void;
  saveLedger: (ledger: Ledger) => Promise<void>;
  saveVoucher: (voucher: Voucher) => Promise<void>;
}

export interface ConfirmMigrationOutcome {
  text: string;
  logs: string[];
  summary?: TallyImportSummary;
  keepPreviewForVouchers: boolean;
}

export async function confirmTallyMigrationImport(
  params: ConfirmMigrationParams
): Promise<ConfirmMigrationOutcome> {
  const { parsedBundle, importOptions, mastersOnly, activeCompany, ledgers, refreshData, setPeriod, saveLedger, saveVoucher } = params;
  const bridge = getDbBridge();

  if (bridge?.importTallyBundle) {
    const result = (await bridge.importTallyBundle(parsedBundle, {
      ...importOptions,
      companyAction: !activeCompany ? 'create_new' : importOptions.companyAction,
      mastersOnly
    })) as TallyImportSummary;
    if (!result.success) {
      throw new Error(result.error || 'Atomic XML import failed.');
    }
    await refreshData();
    const firstImportedFy = result.matchedPeriod
      ? { startDate: result.matchedPeriod.fromDate, endDate: result.matchedPeriod.toDate }
      : parsedBundle.detectedYears[0];
    if (firstImportedFy?.startDate && firstImportedFy?.endDate) {
      setPeriod?.(firstImportedFy.startDate, firstImportedFy.endDate);
    }
    const extraLogs = [
      ...parsedBundle.logs,
      ...(firstImportedFy ? [`Active reporting period set to ${firstImportedFy.startDate} → ${firstImportedFy.endDate}`] : []),
      ...(result.createdCompanyPath ? [`Created & switched to new company: ${result.createdCompanyPath}`] : []),
      ...(result.updatedLedgers ? [`Updated existing ledgers: ${result.updatedLedgers}`] : []),
      ...(result.vouchersUpdated ? [`Updated existing vouchers via Legacy GUID: ${result.vouchersUpdated}`] : []),
      ...(typeof result.unmappedCount === 'number' ? [`Unmapped accounts remaining: ${result.unmappedCount}`] : []),
      ...(result.safetyBackupPath ? [`Safety backup saved: ${result.safetyBackupPath}`] : []),
      ...(result.vouchersSkippedUnbalanced ? [`Skipped unbalanced vouchers: ${result.vouchersSkippedUnbalanced}`] : []),
      ...(result.warnings || []).slice(0, 8),
      ...(result.splitFiles?.map((s) => `Split file (${s.fyLabel}): ${s.filePath}`) || [])
    ];
    return {
      text: `Imported ${result.ledgersImported} ledgers, ${result.stockItemsImported} stock items, and ${result.vouchersImported} vouchers successfully.`,
      logs: extraLogs,
      summary: result,
      keepPreviewForVouchers: mastersOnly && parsedBundle.vouchers.length > 0
    };
  }

  if (!activeCompany) {
    throw new Error('Importing into a new company requires the desktop app bridge.');
  }

  const { importedLedgers, importedVouchers } = await runTallyWebFallbackImport({
    bundle: parsedBundle,
    companyId: activeCompany.id,
    existingLedgers: ledgers,
    saveLedger,
    saveVoucher
  });
  return {
    text: `Imported ${importedLedgers} ledgers and ${importedVouchers} vouchers.`,
    logs: parsedBundle.logs,
    keepPreviewForVouchers: false
  };
}
