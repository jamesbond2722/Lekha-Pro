import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Plus, Sparkles, Trash2, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Ledger } from '../../types';
import { getDbBridge } from '../../services/dbBridge';
import { formatDateToDisplay, formatPaise, generateId } from '../../utils/formatters';
import {
  BANK_STATEMENT_PRESETS,
  categorizeStatementLines,
  loadBankRules,
  parseBankStatementWithPreset,
  saveBankRules,
  type BankCategorizationRule,
  type BankStatementPresetId,
  type CategorizedBankLine
} from '../../utils/bankStatementPresets';
import type { BankStatementLine } from '../../utils/bankStatementMatcher';
import { useTranslation } from '../../i18n/LanguageContext';

interface BankAutoRulesPanelProps {
  bankLedgerId: string;
  bankLedgerName: string;
  ledgers: Ledger[];
  onStatusBanner: (msg: string) => void;
}

export const BankAutoRulesPanel: React.FC<BankAutoRulesPanelProps> = ({
  bankLedgerId,
  bankLedgerName,
  ledgers,
  onStatusBanner
}) => {
  const { activeCompany, openVoucherModal } = useApp();
  const { tr } = useTranslation();
  const fileRef = useRef<HTMLInputElement>(null);

  const [preset, setPreset] = useState<BankStatementPresetId>('AUTO');
  const [rules, setRules] = useState<BankCategorizationRule[]>([]);
  const [rawLines, setRawLines] = useState<BankStatementLine[]>([]);
  const [pattern, setPattern] = useState('');
  const [targetLedgerId, setTargetLedgerId] = useState('');
  const [direction, setDirection] = useState<'any' | 'withdrawal' | 'deposit'>('withdrawal');
  const [voucherType, setVoucherType] = useState<'Payment' | 'Receipt'>('Payment');

  const nonBankLedgers = useMemo(
    () => ledgers.filter((l) => l.id !== bankLedgerId),
    [ledgers, bankLedgerId]
  );

  useEffect(() => {
    if (!targetLedgerId && nonBankLedgers.length > 0) setTargetLedgerId(nonBankLedgers[0].id);
  }, [nonBankLedgers, targetLedgerId]);

  useEffect(() => {
    let active = true;
    void loadBankRules(activeCompany?.id).then((loaded) => {
      if (active) setRules(loaded);
    });
    return () => { active = false; };
  }, [activeCompany?.id]);

  const categorized = useMemo(
    () => categorizeStatementLines(rawLines, rules),
    [rawLines, rules]
  );

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = pattern.trim();
    const target = ledgers.find((l) => l.id === targetLedgerId);
    if (!clean || !target) return;
    const next: BankCategorizationRule[] = [
      ...rules,
      {
        id: `br_${generateId()}`,
        pattern: clean,
        matchType: 'contains',
        direction,
        ledgerId: target.id,
        ledgerName: target.name,
        voucherType
      }
    ];
    setRules(next);
    setPattern('');
    void saveBankRules(activeCompany?.id, next);
    onStatusBanner(`Saved bank narration rule: "${clean}" → ${target.name}`);
  };

  const handleDeleteRule = (id: string) => {
    const next = rules.filter((r) => r.id !== id);
    setRules(next);
    void saveBankRules(activeCompany?.id, next);
  };

  const handleUploadStatement = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (/\.(xlsx|xls)$/i.test(file.name)) {
      const bridge = getDbBridge();
      if (!bridge?.parseXlsxFile) {
        onStatusBanner('Excel statement upload requires LekhaPro desktop; please export as CSV.');
        return;
      }
      const res = await bridge.parseXlsxFile(file.name, new Uint8Array(await file.arrayBuffer()));
      const sheet = res?.sheets?.[0];
      if (!sheet) return;
      const lines = parseBankStatementWithPreset({ headers: sheet.headers, rows: sheet.rows }, preset);
      setRawLines(lines);
      onStatusBanner(`Parsed ${lines.length} statement rows from ${file.name} (${BANK_STATEMENT_PRESETS[preset].label}).`);
      return;
    }
    const text = await file.text();
    const lines = parseBankStatementWithPreset(text, preset);
    setRawLines(lines);
    onStatusBanner(`Parsed ${lines.length} statement rows from ${file.name} (${BANK_STATEMENT_PRESETS[preset].label}).`);
  };

  const handlePostLine = (line: CategorizedBankLine) => {
    const rule = line.matchedRule;
    const target = rule ? ledgers.find((l) => l.id === rule.ledgerId) : nonBankLedgers[0];
    const bank = ledgers.find((l) => l.id === bankLedgerId);
    const amountPaise = line.withdrawalPaise > 0 ? line.withdrawalPaise : line.depositPaise;
    const vType = rule?.voucherType || (line.withdrawalPaise > 0 ? 'Payment' : 'Receipt');
    if (!target || !bank || amountPaise <= 0 || !openVoucherModal) return;

    const drLedger = vType === 'Payment' ? target : bank;
    const crLedger = vType === 'Payment' ? bank : target;
    openVoucherModal(vType, undefined, {
      partyLedgerId: target.id,
      referenceNo: line.refNo || line.description.slice(0, 24),
      entries: [
        { id: generateId(), ledgerId: drLedger.id, ledgerName: drLedger.name, type: 'Dr', amountPaise, narration: line.description },
        { id: generateId(), ledgerId: crLedger.id, ledgerName: crLedger.name, type: 'Cr', amountPaise, narration: line.description }
      ]
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-surface border border-line rounded-xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-fg flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-accent" />
            <span>{tr('Bank Statement Auto-Categorization (100% Offline)')}</span>
          </h2>
          <p className="text-xs text-fg-muted mt-0.5">
            {tr('Pick your bank format (HDFC, SBI, ICICI, Axis, Kotak), upload CSV/Excel, and auto-map recurring narrations.')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Bank Statement Preset"
            value={preset}
            onChange={(e) => setPreset(e.target.value as BankStatementPresetId)}
            className="bg-surface-subtle border border-line rounded-lg px-2.5 py-1.5 text-xs font-semibold text-fg"
          >
            {(Object.keys(BANK_STATEMENT_PRESETS) as BankStatementPresetId[]).map((key) => (
              <option key={key} value={key}>{BANK_STATEMENT_PRESETS[key].label}</option>
            ))}
          </select>
          <input ref={fileRef} type="file" accept=".csv,.txt,.xlsx,.xls" onChange={(e) => void handleUploadStatement(e)} className="hidden" />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-3 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{tr('Upload Statement (CSV / Excel)')}</span>
          </button>
        </div>
      </div>

      <form onSubmit={handleAddRule} className="bg-surface border border-line rounded-xl p-3 flex flex-wrap items-end gap-2 text-xs">
        <div className="flex-1 min-w-[160px]">
          <label className="block text-fg-muted mb-1 font-medium">{tr('If Narration Contains')}</label>
          <input
            type="text"
            aria-label="Rule narration pattern"
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            placeholder="e.g. BESCOM, SWIGGY, RENT"
            className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg"
          />
        </div>
        <div>
          <label className="block text-fg-muted mb-1 font-medium">{tr('When')}</label>
          <select
            aria-label="Rule direction"
            value={direction}
            onChange={(e) => {
              const d = e.target.value as 'any' | 'withdrawal' | 'deposit';
              setDirection(d);
              if (d === 'deposit') setVoucherType('Receipt');
              if (d === 'withdrawal') setVoucherType('Payment');
            }}
            className="bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg"
          >
            <option value="withdrawal">Withdrawal (Paid)</option>
            <option value="deposit">Deposit (Received)</option>
            <option value="any">Any</option>
          </select>
        </div>
        <div className="min-w-[180px]">
          <label className="block text-fg-muted mb-1 font-medium">{tr('Map To Ledger')}</label>
          <select
            aria-label="Target ledger for rule"
            value={targetLedgerId}
            onChange={(e) => setTargetLedgerId(e.target.value)}
            className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg"
          >
            {nonBankLedgers.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </div>
        <button type="submit" className="px-3 py-1.5 rounded-lg bg-accent text-accent-fg font-semibold flex items-center gap-1">
          <Plus className="w-3.5 h-3.5" />
          <span>{tr('Add Rule')}</span>
        </button>
      </form>

      {rules.length > 0 && (
        <div className="flex flex-wrap gap-1.5 text-xs">
          {rules.map((r) => (
            <span key={r.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface border border-line text-fg">
              <span>"{r.pattern}" → <strong>{r.ledgerName}</strong> ({r.voucherType})</span>
              <button type="button" onClick={() => handleDeleteRule(r.id)} aria-label={`Delete rule ${r.pattern}`} className="text-danger hover:opacity-80">
                <Trash2 className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {categorized.length > 0 && (
        <div className="bg-surface border border-line rounded-xl overflow-hidden text-xs">
          <table className="w-full text-left border-collapse">
            <thead className="bg-app border-b border-line font-mono text-fg-muted uppercase">
              <tr>
                <th className="py-2 px-3">Date</th>
                <th className="py-2 px-3">Narration</th>
                <th className="py-2 px-3 text-right">Amount</th>
                <th className="py-2 px-3">Matched Ledger ({bankLedgerName})</th>
                <th className="py-2 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {categorized.map((line) => (
                <tr key={line.id}>
                  <td className="py-2 px-3 font-mono">{formatDateToDisplay(line.date)}</td>
                  <td className="py-2 px-3">{line.description}</td>
                  <td className={`py-2 px-3 text-right font-mono font-bold ${line.withdrawalPaise > 0 ? 'text-danger' : 'text-success'}`}>
                    {line.withdrawalPaise > 0 ? `Dr ${formatPaise(line.withdrawalPaise)}` : `Cr ${formatPaise(line.depositPaise)}`}
                  </td>
                  <td className="py-2 px-3">
                    {line.matchedRule ? (
                      <span className="px-2 py-0.5 rounded bg-accent-soft text-accent font-semibold">{line.matchedRule.ledgerName}</span>
                    ) : (
                      <span className="text-fg-muted italic">Unmapped</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-center">
                    <button type="button" onClick={() => handlePostLine(line)} className="px-2 py-0.5 rounded bg-accent text-accent-fg font-semibold inline-flex items-center gap-1">
                      <span>Post Voucher</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
