import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { loadMigrationFiles, type LoadedXlsxSheet } from '../../services/migrationFileLoader';
import { downloadCsvExport, downloadXmlExport } from '../../services/tallyWebFallbackImport';
import { confirmTallyMigrationImport } from '../../services/migrationImportRunner';
import type { TallyImportOptions, TallyImportSummary, TallyParsedBundle } from '../../shared/tallyImportTypes';
import { TallyImportPreviewCard } from './TallyImportPreviewCard';
import { SpreadsheetImportPanel } from './SpreadsheetImportPanel';
import { LiveConnectorPanel } from './LiveConnectorPanel';
import { XmlBackupPanel } from './XmlBackupPanel';
import { BulkExcelVoucherPanel } from './BulkExcelVoucherPanel';
import { MigrationStatusBanner } from './MigrationStatusBanner';
import { MigrationStepBar } from './MigrationStepBar';
import { formatHumanSyncError } from '../../utils/liveSyncErrorHelper';
import { Upload, FileCode, FileSpreadsheet, Wifi, ArrowLeftRight } from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';

interface TallyMigrationViewProps {
  onCloseStartup?: () => void;
}

type MigrationTab = 'spreadsheet' | 'bulkExcel' | 'live' | 'xml';

export const TallyMigrationView: React.FC<TallyMigrationViewProps> = ({ onCloseStartup }) => {
  const { tr } = useTranslation();
  const { activeCompany, ledgers, vouchers, stockItems, periodFrom, periodTo, setPeriod, saveLedger, saveVoucher, refreshData, updatePluginSettings } = useApp();
  const [activeMethod, setActiveMethod] = useState<MigrationTab>('spreadsheet');
  const [incomingSpreadsheet, setIncomingSpreadsheet] = useState<{ name: string; text: string } | null>(null);
  const [incomingWorkbook, setIncomingWorkbook] = useState<{ fileName: string; sheets: LoadedXlsxSheet[] } | null>(null);
  const [exportScope, setExportScope] = useState<'all' | 'period' | 'masters'>('all');
  const [importStatus, setImportStatus] = useState<{
    type: 'success' | 'error' | 'info' | null;
    text: string;
    logs: string[];
    summary?: TallyImportSummary;
  }>({ type: null, text: '', logs: [] });
  const [parsedBundle, setParsedBundle] = useState<TallyParsedBundle | null>(null);
  const [loadedFiles, setLoadedFiles] = useState<Array<{ name: string; bundle: TallyParsedBundle }>>([]);
  const [importOptions, setImportOptions] = useState<TallyImportOptions>({
    openingFyStartDate: activeCompany?.financialYearStart || '2024-04-01',
    mode: 'running',
    skipDuplicateVouchers: true,
    autoCreateMissingLedgers: true,
    selectedFyIds: []
  });
  const [isProcessing, setIsProcessing] = useState(false);

  const effectiveFrom = periodFrom || activeCompany?.financialYearStart || '';
  const effectiveTo = periodTo || activeCompany?.financialYearEnd || '';

  const handleExportXml = () => { if (activeCompany) downloadXmlExport(activeCompany, ledgers, vouchers, stockItems, exportScope, effectiveFrom, effectiveTo); };
  const handleExportCsv = () => { if (activeCompany) downloadCsvExport(activeCompany, ledgers, vouchers, exportScope, effectiveFrom, effectiveTo); };
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const applyReadyBundle = (bundle: TallyParsedBundle, sourceLabel: string) => {
    setParsedBundle(bundle);
    const defaultFyStart = bundle.detectedYears[0]?.startDate || bundle.booksFrom || activeCompany?.financialYearStart || '2024-04-01';
    const srcComp = (bundle.companyName || bundle.companyProfile?.name || '').trim().toLowerCase();
    const activeComp = (activeCompany?.name || '').trim().toLowerCase();
    const hasMismatch = Boolean(srcComp && activeComp && srcComp !== activeComp);
    setImportOptions((prev) => ({
      ...prev,
      openingFyStartDate: defaultFyStart,
      selectedFyIds: bundle.detectedYears.map((y) => y.id),
      companyAction: !activeCompany || hasMismatch ? 'create_new' : 'keep_current',
      updateCompanyProfile: !hasMismatch
    }));
    setImportStatus({ type: 'info', text: `Analyzed ${sourceLabel}. Review Financial Years and click Import.`, logs: bundle.logs });
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files ? Array.from(e.target.files) : [];
    if (fileList.length === 0) return;

    setIsProcessing(true);
    setImportStatus({ type: 'info', text: 'Reading selected file(s)...', logs: [] });
    try {
      const loaded = await loadMigrationFiles(fileList, loadedFiles);
      if (loaded.kind === 'xlsx') {
        setActiveMethod('spreadsheet');
        setIncomingSpreadsheet(null);
        setIncomingWorkbook({ fileName: loaded.fileName, sheets: loaded.sheets });
        setImportStatus({ type: 'info', text: `Loaded Excel workbook ${loaded.fileName} (${loaded.sheets.length} sheet(s)). Map columns and click Analyze.`, logs: [] });
      } else if (loaded.kind === 'csv') {
        setActiveMethod('spreadsheet');
        setIncomingWorkbook(null);
        setIncomingSpreadsheet({ name: loaded.fileName, text: loaded.text });
        setImportStatus({ type: 'info', text: `Loaded ${loaded.fileName}. Review column mapping and click Analyze.`, logs: [] });
      } else {
        setLoadedFiles(loaded.nextLoaded);
        applyReadyBundle(loaded.merged, loaded.sourceLabel);
      }
    } catch (err: any) {
      setImportStatus({ type: 'error', text: formatHumanSyncError(err).message, logs: [] });
    } finally {
      setIsProcessing(false);
      e.target.value = '';
    }
  };

  const handleConfirmImport = async (mastersOnly = false) => {
    if (!parsedBundle) return;
    setIsProcessing(true);
    setImportStatus({
      type: 'info',
      text: mastersOnly ? 'Updating masters & company profile...' : 'Importing data safely into company books...',
      logs: parsedBundle.logs
    });

    try {
      const outcome = await confirmTallyMigrationImport({
        parsedBundle,
        importOptions,
        mastersOnly,
        activeCompany,
        ledgers,
        refreshData,
        setPeriod,
        saveLedger,
        saveVoucher
      });
      setImportStatus({
        type: 'success',
        text: outcome.text,
        logs: outcome.logs,
        summary: outcome.summary
      });
      await updatePluginSettings({ onboardingStatus: 'pending' });
      if (outcome.keepPreviewForVouchers) {
        setImportOptions((prev) => ({ ...prev, companyAction: 'keep_current', updateCompanyProfile: false }));
      } else {
        setParsedBundle(null);
        setLoadedFiles([]);
      }
    } catch (err: any) {
      setImportStatus({
        type: 'error',
        text: formatHumanSyncError(err).message,
        logs: parsedBundle.logs
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const currentStep: 1 | 2 | 3 =
    importStatus.type === 'success' ? 3 : parsedBundle ? 2 : 1;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto w-full bg-app text-fg">
      <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-4 animate-fadeIn">
        {/* Header */}
        <div className="bg-surface border border-line rounded-xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-accent-soft text-accent shrink-0">
              <ArrowLeftRight className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-fg">{tr('Data Import & Migration Center')}</h2>
              <p className="text-fg-muted text-xs mt-0.5">
                {tr('Switch effortlessly from Excel, CSV, Zoho Books, Vyapar, Busy, Marg, Live Desktop Port 9000, or legacy XML backups')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onCloseStartup && (
              <button
                type="button"
                onClick={onCloseStartup}
                className="px-3 py-2 rounded-lg border border-line bg-app hover:border-accent text-fg text-xs font-semibold transition"
              >
                ← {tr('Back to Start')} (Esc)
              </button>
            )}
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-accent hover:opacity-95 text-accent-fg text-xs font-semibold cursor-pointer transition shadow-sm shrink-0">
              <Upload className="w-4 h-4" />
              <span>{tr(isProcessing ? 'Analyzing...' : 'Upload Excel / CSV / XML')}</span>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".xlsx,.xls,.csv,.tsv,.txt,.xml"
                className="hidden"
                onChange={(e) => void handleFilesSelected(e)}
                disabled={isProcessing}
              />
            </label>
          </div>
        </div>

        <MigrationStepBar currentStep={currentStep} />

        {/* Method Tabs */}
        <div className="bg-surface p-1 rounded-xl border border-line flex flex-wrap gap-1 w-fit text-xs shadow-sm">
          {([
            ['spreadsheet', FileSpreadsheet, 'Excel / CSV & Copy-Paste'],
            ['live', Wifi, 'Direct Live Sync (Port 9000)'],
            ['xml', FileCode, 'XML Files & Backup Exports']
          ] as Array<[MigrationTab, React.ElementType, string]>).map(([id, Icon, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveMethod(id)}
              className={`px-3.5 py-2 rounded-lg font-medium flex items-center gap-1.5 transition ${
                activeMethod === id
                  ? 'bg-accent text-accent-fg font-semibold shadow-sm'
                  : 'text-fg-secondary hover:text-fg hover:bg-surface-subtle'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tr(label)}</span>
            </button>
          ))}
        </div>

        {activeMethod === 'spreadsheet' && (
          <SpreadsheetImportPanel
            activeCompanyName={activeCompany?.name || ''}
            incomingText={incomingSpreadsheet}
            incomingWorkbook={incomingWorkbook}
            onBrowseCsvClick={() => fileInputRef.current?.click()}
            onBundleReady={applyReadyBundle}
            onError={(msg) => setImportStatus({ type: 'error', text: msg, logs: [] })}
          />
        )}

        {activeMethod === 'live' && (
          <LiveConnectorPanel
            defaultFromDate={effectiveFrom}
            defaultToDate={effectiveTo}
            onBundleReady={applyReadyBundle}
            onError={(msg) => setImportStatus({ type: 'error', text: msg, logs: [] })}
          />
        )}

        {activeMethod === 'bulkExcel' && <BulkExcelVoucherPanel />}

      {activeMethod === 'xml' && (
          <XmlBackupPanel
            exportScope={exportScope}
            setExportScope={setExportScope}
            effectiveFrom={effectiveFrom}
            effectiveTo={effectiveTo}
            isProcessing={isProcessing}
            loadedFiles={loadedFiles}
            onExportXml={handleExportXml}
            onExportCsv={handleExportCsv}
            onBrowseXml={() => fileInputRef.current?.click()}
          />
        )}

      {parsedBundle && (
        <TallyImportPreviewCard
          activeCompanyName={activeCompany?.name || ''}
          bundle={parsedBundle}
          options={importOptions}
          isImporting={isProcessing}
          onChangeOptions={setImportOptions}
          onConfirmImport={handleConfirmImport}
          onClear={() => {
            setParsedBundle(null);
            setLoadedFiles([]);
            setImportStatus({ type: null, text: '', logs: [] });
          }}
        />
      )}

        <MigrationStatusBanner
          type={importStatus.type}
          text={importStatus.text}
          logs={importStatus.logs}
          monthlyCoverage={importStatus.summary?.monthlyCoverage}
          openingReconciliation={importStatus.summary?.openingReconciliation}
        />
      </div>
    </div>
  );
};
