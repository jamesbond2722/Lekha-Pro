import React, { useMemo, useRef, useState } from 'react';
import { Barcode, CheckCircle2, ShoppingBag, Zap } from 'lucide-react';
import type { VoucherFormReturn } from './useVoucherForm';
import { MoneyInput } from '../common/inputs';
import { formatPaise } from '../../utils/formatters';
import { HardwareScannerDetector, matchItemByBarcode } from '../../utils/barcodeScannerHandler';
import { useTranslation } from '../../i18n/LanguageContext';

interface PosBarcodeBarProps {
  form: VoucherFormReturn;
  onScanMatched?: (message: string) => void;
}

export function applyBarcodeScanToForm(form: VoucherFormReturn, rawCode: string): string | null {
  const code = rawCode.trim();
  if (!code) return null;
  const stockItems = form.stockItems || [];
  const lower = code.toLowerCase();

  const aliasMatch = stockItems.find(
    (it) => (it.barcode || '').trim().toLowerCase() === lower || (it.alias || '').trim().toLowerCase() === lower
  );
  const resolved =
    aliasMatch ||
    matchItemByBarcode(
      stockItems.map((it) => ({
        id: it.id,
        name: it.name,
        barcode: it.barcode || undefined,
        hsnCode: it.hsnCode,
        ratePaise: it.standardSellingPricePaise
      })),
      code
    )?.item;

  if (!resolved) return null;
  const existingIdx = form.stockEntries.findIndex((se) => se.itemId === resolved.id);
  if (existingIdx >= 0) {
    const nextQty = (form.stockEntries[existingIdx].qty || 0) + 1;
    form.handleUpdateStockEntry(existingIdx, {
      qty: nextQty,
      qtyMilli: Math.round(nextQty * 1000)
    });
    return `Scanned: ${resolved.name} (Qty: ${nextQty})`;
  }
  form.handleAddStockItem(resolved.id, resolved.name);
  return `Added: ${resolved.name} (Qty: 1)`;
}

export function usePosHardwareKeyCapture(form: VoucherFormReturn, onScanResult: (msg: string | null) => void) {
  const detectorRef = useRef<HardwareScannerDetector | null>(null);
  return (e: React.KeyboardEvent) => {
    if (!detectorRef.current) {
      detectorRef.current = new HardwareScannerDetector((scanned) => {
        onScanResult(applyBarcodeScanToForm(form, scanned));
      });
    }
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
      return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const consumed = detectorRef.current.handleKeyPress(e.key, Date.now());
    if (consumed) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
}

export const PosBarcodeBar: React.FC<PosBarcodeBarProps> = ({ form, onScanMatched }) => {
  const { tr } = useTranslation();
  const scanRef = useRef<HTMLInputElement>(null);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [scanToast, setScanToast] = useState<string | null>(null);
  const [posMode, setPosMode] = useState(false);
  const [tenderedPaise, setTenderedPaise] = useState(0);

  const isSales = form.activeType === 'Sales';
  const billTotalPaise = useMemo(() => {
    const itemsSum = (form.stockEntries || []).reduce(
      (sum, se) => sum + (se.totalPaise || se.amountPaise || 0),
      0
    );
    const chargesSum = (form.charges || []).reduce((sum, ch) => sum + (ch.amountPaise || 0), 0);
    return itemsSum + chargesSum + (form.roundOffPaise || 0);
  }, [form.stockEntries, form.charges, form.roundOffPaise]);

  const changeDuePaise = tenderedPaise - billTotalPaise;

  const submitCode = (raw: string) => {
    const msg = applyBarcodeScanToForm(form, raw);
    if (msg) {
      setScanToast(msg);
      onScanMatched?.(msg);
      setBarcodeInput('');
    } else if (raw.trim()) {
      setScanToast(`No item found for "${raw.trim()}"`);
    }
  };

  const togglePosMode = () => {
    const next = !posMode;
    setPosMode(next);
    if (next) {
      const cashLedger = (form.ledgers || []).find(
        (l) => l.name.toLowerCase() === 'cash' || l.name.toLowerCase().includes('cash in hand')
      );
      if (cashLedger) {
        form.setPartyLedgerId(cashLedger.id);
      }
      form.setInstrumentType('Cash');
      requestAnimationFrame(() => scanRef.current?.focus());
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex items-center">
          <Barcode className="w-3.5 h-3.5 text-accent absolute left-2 pointer-events-none" />
          <input
            ref={scanRef}
            type="text"
            tabIndex={-1}
            aria-label="Scan barcode"
            data-testid="pos-barcode-input"
            placeholder={tr('Scan Barcode / Alias...')}
            value={barcodeInput}
            onChange={(e) => setBarcodeInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                e.stopPropagation();
                submitCode(barcodeInput);
              }
            }}
            className="w-44 bg-app border border-line rounded-lg pl-7 pr-2 py-1 text-xs font-mono text-fg focus:outline-none focus:border-accent"
          />
        </div>

        {isSales && (
          <button
            type="button"
            tabIndex={-1}
            data-testid="pos-cash-memo-toggle"
            aria-pressed={posMode}
            onClick={togglePosMode}
            className={`text-xs px-2.5 py-1 rounded-lg border font-semibold inline-flex items-center gap-1 transition ${
              posMode
                ? 'bg-accent text-accent-fg border-accent'
                : 'bg-surface border-line text-fg hover:border-accent'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{tr(posMode ? 'POS Cash Memo: ON' : 'POS Cash Memo')}</span>
          </button>
        )}

        {scanToast && (
          <span data-testid="pos-scan-toast" className="text-[11px] font-mono text-success flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" />
            <span>{scanToast}</span>
          </span>
        )}
      </div>

      {isSales && posMode && (
        <div
          data-testid="pos-counter-strip"
          className="bg-surface-subtle border border-accent/40 rounded-lg px-3 py-1.5 flex flex-wrap items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-4 font-mono">
            <span>
              {tr('Bill Total:')} <strong className="text-fg tabular-nums">{formatPaise(billTotalPaise)}</strong>
            </span>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-fg-muted">{tr('Cash Tendered (₹):')}</span>
              <MoneyInput
                aria-label="Cash Tendered"
                valuePaise={tenderedPaise}
                onChangePaise={setTenderedPaise}
                className="w-28 bg-app border border-line focus:border-accent rounded px-2 py-0.5 text-right font-mono text-fg"
              />
            </label>
            <span>
              {tr('Change Due:')}{' '}
              <strong
                data-testid="pos-change-due"
                className={`tabular-nums ${changeDuePaise >= 0 ? 'text-success' : 'text-warning'}`}
              >
                {tenderedPaise > 0 ? formatPaise(Math.max(0, changeDuePaise)) : '₹0.00'}
              </strong>
            </span>
          </div>
          <button
            type="button"
            tabIndex={-1}
            data-testid="pos-quick-save-btn"
            onClick={() => void form.handleSave()}
            className="px-3 py-1 rounded bg-accent text-accent-fg font-bold inline-flex items-center gap-1"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{tr('Post Cash Memo (Ctrl+A)')}</span>
          </button>
        </div>
      )}
    </div>
  );
};
