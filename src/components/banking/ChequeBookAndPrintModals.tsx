import React, { useState } from 'react';
import { formatPaise, numberToIndianWords } from '../../utils/formatters';
import type { ChequeItem } from './ChequeRegisterSection';
import type { ChequeLayoutCoordinates } from '../../../electron/engine/banking/types';
import { Printer, Save, SlidersHorizontal, X } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';
import { NumericTextInput } from '../common/inputs';

interface ChequeBookModalProps {
  bankName: string;
  onClose: () => void;
  onSave: (data: { bookName: string; seriesFrom: number; seriesTo: number; width: number }) => Promise<void>;
}

export const ChequeBookModal: React.FC<ChequeBookModalProps> = ({ bankName, onClose, onSave }) => {
  const [bookName, setBookName] = useState(`${bankName} Book`);
  const [seriesFrom, setSeriesFrom] = useState('100001');
  const [seriesTo, setSeriesTo] = useState('100050');
  const [width, setWidth] = useState('6');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fromNum = parseInt(seriesFrom, 10) || 0;
  const toNum = parseInt(seriesTo, 10) || 0;
  const digitWidth = Math.max(4, Math.min(10, parseInt(width, 10) || 6));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (toNum < fromNum || fromNum <= 0) {
      setError('Ending cheque number must be >= starting number.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({ bookName: bookName.trim(), seriesFrom: fromNum, seriesTo: toNum, width: digitWidth });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save cheque book.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      isOpen={true}
      onDismiss={onClose}
      ariaLabel={`New Cheque Book (${bankName})`}
      maxWidthClass="max-w-md"
      panelClassName="border-accent rounded-lg"
    >
      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-accent uppercase font-mono">New Cheque Book ({bankName})</h3>
          <button type="button" onClick={onClose} className="text-fg-muted hover:text-fg"><X className="w-4 h-4" /></button>
        </div>
        {error && <div className="text-xs text-danger bg-app border border-danger p-2 rounded">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block text-fg-muted mb-1">Cheque Book Name</label>
            <input type="text" autoFocus value={bookName} onChange={(e) => setBookName(e.target.value)}
              className="w-full bg-app border border-line p-2 rounded text-fg" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-fg-muted mb-1">From Leaf *</label>
              <NumericTextInput allowDecimal={false} required value={seriesFrom} onChange={(e) => setSeriesFrom(e.target.value)}
                className="w-full bg-app border border-line p-2 rounded text-fg font-mono" />
            </div>
            <div>
              <label className="block text-fg-muted mb-1">To Leaf *</label>
              <NumericTextInput allowDecimal={false} required value={seriesTo} onChange={(e) => setSeriesTo(e.target.value)}
                className="w-full bg-app border border-line p-2 rounded text-fg font-mono" />
            </div>
            <div>
              <label className="block text-fg-muted mb-1">Digits</label>
              <NumericTextInput allowDecimal={false} value={width} onChange={(e) => setWidth(e.target.value)}
                className="w-full bg-app border border-line p-2 rounded text-fg font-mono" />
            </div>
          </div>
          {toNum >= fromNum && fromNum > 0 && (
            <div className="bg-app border border-line rounded p-2 text-fg-muted font-mono">
              Preview: {String(fromNum).padStart(digitWidth, '0')} to {String(toNum).padStart(digitWidth, '0')} ({toNum - fromNum + 1} leaves)
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-3 py-1.5 bg-app border border-line text-fg rounded font-semibold">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-1.5 bg-accent text-accent-fg font-bold rounded">
              {saving ? 'Creating...' : 'Create Cheque Book'}
            </button>
          </div>
        </form>
      </div>
    </ModalShell>
  );
};

interface ChequePrintModalProps {
  cheque: ChequeItem | null;
  bankName: string;
  initialLayout: ChequeLayoutCoordinates;
  onSaveLayout: (layout: ChequeLayoutCoordinates) => Promise<void>;
  onClose: () => void;
}

export const ChequePrintModal: React.FC<ChequePrintModalProps> = ({
  cheque,
  bankName,
  initialLayout,
  onSaveLayout,
  onClose
}) => {
  const [layout, setLayout] = useState<ChequeLayoutCoordinates>(initialLayout);
  const [showCalibrate, setShowCalibrate] = useState(cheque === null);
  const [acPayee, setAcPayee] = useState(true);
  const [saving, setSaving] = useState(false);

  const previewCheque: ChequeItem = cheque || {
    id: 'preview',
    chequeNo: '000101',
    bankName,
    payee: 'Sample Vendor Enterprises Pvt Ltd',
    date: '2026-04-15',
    amountPaise: 2545000,
    status: 'ISSUED'
  };

  const formattedDate = (() => {
    const [y, m, d] = previewCheque.date.split('-');
    return y && m && d ? `${d} ${m} ${y}`.replace(/\s+/g, '') : previewCheque.date;
  })();

  const updateFieldCoord = (
    field: 'date' | 'payee' | 'amountFigures' | 'amountWordsLine1' | 'crossing',
    axis: 'x' | 'y',
    val: number
  ) => {
    setLayout((prev) => ({
      ...prev,
      [field]: { ...(prev[field] || { x: 20, y: 20 }), [axis]: val }
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveLayout(layout);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      isOpen={true}
      onDismiss={onClose}
      ariaLabel={cheque ? `Cheque Leaf Print — Chq #${cheque.chequeNo}` : `Cheque Print Calibration — ${bankName}`}
      maxWidthClass="max-w-4xl"
      panelClassName="border-accent rounded-lg"
    >
      <div className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-accent uppercase font-mono">
              {cheque ? `Cheque Leaf Print — Chq #${cheque.chequeNo}` : `Cheque Print Calibration — ${bankName}`}
            </h3>
            <p className="text-xs text-fg-muted">CTS-2010 standard layout (203mm × 92mm) • Adjust X/Y offsets in millimetres</p>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs flex items-center gap-1.5 text-fg">
              <input type="checkbox" checked={acPayee} onChange={(e) => setAcPayee(e.target.checked)} />
              <span>A/c Payee Stamp</span>
            </label>
            <button type="button" onClick={() => setShowCalibrate((s) => !s)}
              className="px-2.5 py-1 bg-app border border-line text-fg text-xs rounded font-mono flex items-center gap-1">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{showCalibrate ? 'Hide Calibrator' : 'Calibrate (mm)'}</span>
            </button>
            <button type="button" onClick={onClose} className="text-fg-muted hover:text-fg p-1"><X className="w-4 h-4" /></button>
          </div>
        </div>

        <div className="overflow-x-auto bg-app border border-line rounded p-4 flex justify-center">
          <div
            className="relative bg-surface border border-accent/60 shadow-inner font-mono text-fg print:border-none print:shadow-none"
            style={{ width: '203mm', height: '92mm', minWidth: '640px' }}
          >
            {acPayee && layout.crossing && (
              <div
                className="absolute text-[10px] font-bold uppercase tracking-wider border-y border-fg px-1"
                style={{ left: `${layout.crossing.x}mm`, top: `${layout.crossing.y}mm`, transform: 'rotate(-8deg)' }}
              >
                {layout.crossing.text || 'A/C PAYEE ONLY'}
              </div>
            )}

            <div
              className="absolute text-xs font-bold"
              style={{
                left: `${layout.date.x}mm`,
                top: `${layout.date.y}mm`,
                letterSpacing: `${layout.date.letterSpacing ?? 4}px`
              }}
            >
              {formattedDate}
            </div>

            <div
              className="absolute text-sm font-bold truncate"
              style={{
                left: `${layout.payee.x}mm`,
                top: `${layout.payee.y}mm`,
                maxWidth: `${layout.payee.maxWidth ?? 135}mm`
              }}
            >
              *** {previewCheque.payee} ***
            </div>

            <div
              className="absolute text-xs leading-relaxed max-w-[120mm]"
              style={{ left: `${layout.amountWordsLine1.x}mm`, top: `${layout.amountWordsLine1.y}mm` }}
            >
              {numberToIndianWords(previewCheque.amountPaise)}
            </div>

            <div
              className="absolute text-sm font-bold"
              style={{ left: `${layout.amountFigures.x}mm`, top: `${layout.amountFigures.y}mm` }}
            >
              **{formatPaise(previewCheque.amountPaise)}/-
            </div>

            <div className="absolute bottom-2 left-4 text-[10px] text-fg-muted">
              {bankName} • Chq #{previewCheque.chequeNo}
            </div>
          </div>
        </div>

        {showCalibrate && (
          <div className="bg-app border border-line rounded p-3 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            {([
              ['date', 'Date (D D M M...)'],
              ['payee', 'Payee Name'],
              ['amountWordsLine1', 'Amount Words'],
              ['amountFigures', 'Amount ₹'],
              ['crossing', 'A/c Payee']
            ] as const).map(([key, label]) => {
              const pt = layout[key] || { x: 20, y: 20 };
              return (
                <div key={key} className="space-y-1">
                  <div className="font-bold text-accent">{label}</div>
                  <div className="flex gap-1 items-center">
                    <span className="text-fg-muted w-4">X</span>
                    <NumericTextInput maxDecimals={2} value={pt.x} onChange={(e) => updateFieldCoord(key, 'x', Number(e.target.value))}
                      className="w-full bg-surface border border-line px-1.5 py-1 rounded font-mono text-fg" />
                  </div>
                  <div className="flex gap-1 items-center">
                    <span className="text-fg-muted w-4">Y</span>
                    <NumericTextInput maxDecimals={2} value={pt.y} onChange={(e) => updateFieldCoord(key, 'y', Number(e.target.value))}
                      className="w-full bg-surface border border-line px-1.5 py-1 rounded font-mono text-fg" />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={handleSave} disabled={saving}
            className="px-3 py-1.5 bg-app border border-accent text-accent font-bold rounded text-xs flex items-center gap-1.5">
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Bank Layout'}</span>
          </button>
          <button type="button" onClick={() => window.print()}
            className="px-4 py-1.5 bg-accent text-accent-fg font-bold rounded text-xs flex items-center gap-1.5">
            <Printer className="w-3.5 h-3.5" />
            <span>Print Cheque Leaf</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
