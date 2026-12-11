import React from 'react';
import { AlertTriangle, CheckCircle2, FolderGit2, Layers } from 'lucide-react';
import type { TallyImportOptions, TallyParsedBundle } from '../../shared/tallyImportTypes';
import { TallyCompanyMismatchBanner } from './TallyCompanyMismatchBanner';
import { scanNegativeStockInBundle } from '../../shared/negativeStockImportCheck';

interface Props {
  activeCompanyName: string;
  bundle: TallyParsedBundle;
  options: TallyImportOptions;
  isImporting: boolean;
  onChangeOptions: (next: TallyImportOptions) => void;
  onConfirmImport: (mastersOnly?: boolean) => void;
  onClear: () => void;
}

export const TallyImportPreviewCard: React.FC<Props> = ({
  activeCompanyName,
  bundle,
  options,
  isImporting,
  onChangeOptions,
  onConfirmImport,
  onClear
}) => {
  const fyChoices = bundle.detectedYears;
  const selectedFys = new Set(
    options.selectedFyIds && options.selectedFyIds.length > 0
      ? options.selectedFyIds
      : fyChoices.map((y) => y.id)
  );

  const toggleFy = (fyId: string) => {
    const next = new Set(selectedFys);
    if (next.has(fyId)) {
      if (next.size > 1) next.delete(fyId);
    } else {
      next.add(fyId);
    }
    onChangeOptions({ ...options, selectedFyIds: Array.from(next) });
  };

  const negStockWarnings = React.useMemo(() => scanNegativeStockInBundle(bundle), [bundle]);
  const [negStockChoice, setNegStockChoice] = React.useState<'keep' | 'review'>('keep');

  const isXmlBundle = !bundle.logs?.some((l) => /spreadsheet|live/i.test(l));

  return (
    <div className="mt-4 rounded-xl border border-line bg-surface p-4 space-y-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-fg">
            {isXmlBundle ? 'Analyzed XML Bundle' : 'Analyzed Import Bundle'}{' '}
            {bundle.companyName ? `— ${bundle.companyName}` : ''}
          </h4>
          <p className="text-xs text-fg-muted mt-0.5 tabular-nums">
            {bundle.groups.length} groups • {bundle.ledgers.length} ledgers • {bundle.stockItems.length} stock items •{' '}
            {bundle.vouchers.length} vouchers
            {typeof bundle.openingDrPaise === 'number' && typeof bundle.openingCrPaise === 'number' && (bundle.openingDrPaise > 0 || bundle.openingCrPaise > 0) && (
              <>
                {' '}• Opening Dr ₹{(bundle.openingDrPaise / 100).toLocaleString('en-IN')} / Cr ₹{(bundle.openingCrPaise / 100).toLocaleString('en-IN')}
              </>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onClear}
          disabled={isImporting}
          className="px-2.5 py-1 text-xs rounded border border-line text-fg-muted hover:text-fg"
        >
          Clear Files
        </button>
      </div>

      <TallyCompanyMismatchBanner
        activeCompanyName={activeCompanyName}
        xmlCompanyName={bundle.companyName}
        xmlProfile={bundle.companyProfile}
        companyAction={options.companyAction || 'keep_current'}
        updateProfileOnMatch={Boolean(options.updateCompanyProfile)}
        onChangeAction={(action) => onChangeOptions({ ...options, companyAction: action })}
        onToggleUpdateOnMatch={(next) => onChangeOptions({ ...options, updateCompanyProfile: next })}
      />

      {bundle.warnings.length > 0 && (
        <div className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs text-fg flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Pre-Import Checks ({bundle.warnings.length})</p>
            {bundle.warnings.slice(0, 6).map((w, idx) => (
              <p key={idx} className="text-fg-muted">{w}</p>
            ))}
          </div>
        </div>
      )}

      {bundle.monthlyCoverage && bundle.monthlyCoverage.length > 0 && (
        <div className="rounded-lg border border-line bg-surface-subtle p-2.5 space-y-1.5 text-xs">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-fg-secondary">Month-by-Month Voucher Coverage</span>
            <span className="text-fg-muted tabular-nums">
              {bundle.earliestVoucherDate} → {bundle.latestVoucherDate}
            </span>
          </div>
          <div className="grid grid-cols-6 sm:grid-cols-12 gap-1 text-center font-mono text-[10px] tabular-nums">
            {bundle.monthlyCoverage.slice(-12).map((mc) => (
              <div
                key={mc.monthKey}
                className={`rounded px-1 py-1 border ${
                  mc.voucherCount > 0
                    ? 'border-accent/40 bg-accent-soft text-accent font-bold'
                    : 'border-line bg-surface text-fg-muted opacity-70'
                }`}
                title={`${mc.label}: ${mc.voucherCount} voucher(s)`}
              >
                <div>{mc.label.split(' ')[0]}</div>
                <div>{mc.voucherCount}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label htmlFor="opening-fy-select" className="block text-xs font-semibold text-fg mb-1">
            Opening Balances Apply to Year
          </label>
          <select
            id="opening-fy-select"
            value={options.openingFyStartDate}
            onChange={(e) => onChangeOptions({ ...options, openingFyStartDate: e.target.value })}
            className="w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-fg"
          >
            {fyChoices.length === 0 ? (
              <option value={options.openingFyStartDate}>{options.openingFyStartDate}</option>
            ) : (
              fyChoices.map((fy) => (
                <option key={fy.id} value={fy.startDate}>
                  {fy.label} ({fy.startDate} to {fy.endDate})
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <span className="block text-xs font-semibold text-fg mb-1">Multi-Year Books Mode</span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChangeOptions({ ...options, mode: 'running' })}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${
                options.mode === 'running'
                  ? 'border-accent bg-accent/10 text-accent'
                  : 'border-line bg-surface text-fg-muted'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Running Books
            </button>
            <button
              type="button"
              onClick={() => onChangeOptions({ ...options, mode: 'split' })}
              disabled={fyChoices.length <= 1}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold disabled:opacity-50 ${
                options.mode === 'split'
                  ? 'border-accent bg-accent/10 text-accent'
                  : 'border-line bg-surface text-fg-muted'
              }`}
            >
              <FolderGit2 className="w-3.5 h-3.5" />
              Split by Year
            </button>
          </div>
        </div>
      </div>

      {fyChoices.length > 0 && (
        <div>
          <span className="block text-xs font-semibold text-fg mb-1.5">Financial Years to Import</span>
          <div className="flex flex-wrap gap-2">
            {fyChoices.map((fy) => (
              <label
                key={fy.id}
                className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1 text-xs text-fg cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={selectedFys.has(fy.id)}
                  onChange={() => toggleFy(fy.id)}
                />
                <span>{fy.label}</span>
                <span className="text-fg-muted">({fy.voucherCount})</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {negStockWarnings.length > 0 && (
        <div
          data-testid="import-negative-stock-alert"
          className="rounded-lg border border-warning/60 bg-warning/10 p-3 text-xs space-y-2"
        >
          <div className="flex items-start gap-2 text-warning font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Negative Stock Detected in {negStockWarnings.length} Item(s) (Preserved Exactly as in Source Books)
            </span>
          </div>
          <p className="text-[11px] text-fg-secondary">
            Examples: {negStockWarnings.slice(0, 4).map((w) => `${w.itemName} (${(w.projectedClosingQtyMilli / 1000).toFixed(2)} ${w.unitSymbol})`).join(', ')}
            {negStockWarnings.length > 4 ? ` +${negStockWarnings.length - 4} more` : ''}.
          </p>
          <div className="flex flex-wrap gap-4 text-[11px] text-fg">
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
              <input type="radio" name="negStockChoice" checked={negStockChoice === 'keep'} onChange={() => setNegStockChoice('keep')} />
              <span>Keep exact negative balances (Matches Previous Software Closing Stock)</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
              <input type="radio" name="negStockChoice" checked={negStockChoice === 'review'} onChange={() => setNegStockChoice('review')} />
              <span>Keep &amp; review in Exception Reports after import</span>
            </label>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-4 text-xs text-fg">
        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={options.skipDuplicateVouchers}
            onChange={(e) => onChangeOptions({ ...options, skipDuplicateVouchers: e.target.checked })}
          />
          Skip duplicate vouchers
        </label>
        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={options.autoCreateMissingLedgers}
            onChange={(e) => onChangeOptions({ ...options, autoCreateMissingLedgers: e.target.checked })}
          />
          Auto-create missing ledgers in Suspense A/c
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={isImporting}
          onClick={() => onConfirmImport(true)}
          className="py-2.5 border border-accent bg-surface hover:bg-accent/10 disabled:opacity-50 text-accent rounded-lg font-bold text-xs flex items-center justify-center gap-2"
        >
          <Layers className="w-4 h-4" />
          {isImporting ? 'Updating Masters...' : 'Step 1: Import / Update Masters Only'}
        </button>
        <button
          type="button"
          disabled={isImporting}
          onClick={() => onConfirmImport(false)}
          className="py-2.5 bg-accent hover:bg-accent/90 disabled:opacity-50 text-accent-fg rounded-lg font-bold text-xs flex items-center justify-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4" />
          {isImporting
            ? 'Importing Safely into Books...'
            : options.mode === 'split' && fyChoices.length > 1
              ? `Import & Split into ${selectedFys.size} Year Files`
              : 'Import All Analyzed Data Now'}
        </button>
      </div>
    </div>
  );
};
