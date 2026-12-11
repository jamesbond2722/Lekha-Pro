import React, { useEffect, useState } from 'react';
import { Globe, RefreshCw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { fetchCurrencies, setExchangeRateEntry } from '../../services/voucherExtrasService';
import { formatPaise, rupeesToPaise } from '../../utils/formatters';
import type { VoucherFormReturn } from './useVoucherForm';
import { NumericTextInput } from '../common/inputs';

export const MultiCurrencyBar: React.FC<{ form: VoucherFormReturn }> = ({ form }) => {
  const { pluginSettings } = useApp();
  const {
    voucherDate,
    currencyCode = 'INR',
    setCurrencyCode,
    exchangeRatePaise = 100,
    setExchangeRatePaise,
    foreignTotalCents = 0,
    setForeignTotalCents,
    entries,
    setEntries
  } = form;

  const [currencies, setCurrencies] = useState<Array<{ id: string; code: string; symbol: string; latestRatePaise: number }>>([
    { id: 'curr_inr', code: 'INR', symbol: '₹', latestRatePaise: 100 },
    { id: 'curr_usd', code: 'USD', symbol: '$', latestRatePaise: 8400 },
    { id: 'curr_eur', code: 'EUR', symbol: '€', latestRatePaise: 9100 },
    { id: 'curr_gbp', code: 'GBP', symbol: '£', latestRatePaise: 10600 },
    { id: 'curr_aed', code: 'AED', symbol: 'AED', latestRatePaise: 2285 }
  ]);
  const [foreignInput, setForeignInput] = useState(
    foreignTotalCents > 0 ? (foreignTotalCents / 100).toFixed(2) : ''
  );

  useEffect(() => {
    if (!pluginSettings?.multiCurrency) return;
    fetchCurrencies(voucherDate).then((rows) => {
      if (Array.isArray(rows) && rows.length > 0) setCurrencies(rows);
    }).catch(() => {});
  }, [pluginSettings?.multiCurrency, voucherDate]);

  if (!pluginSettings?.multiCurrency) return null;

  const rateRupees = (exchangeRatePaise / 100).toFixed(2);
  const fCents = rupeesToPaise(foreignInput || '0');
  const inrPreviewPaise = currencyCode === 'INR' ? fCents : Math.round((fCents * exchangeRatePaise) / 100);

  const handleSelectCurrency = (code: string) => {
    setCurrencyCode?.(code);
    const match = currencies.find((c) => c.code === code);
    if (match) setExchangeRatePaise?.(match.latestRatePaise || 100);
  };

  const handleApplyForex = async () => {
    const selected = currencies.find((c) => c.code === currencyCode);
    if (selected && currencyCode !== 'INR') {
      await setExchangeRateEntry(selected.id, voucherDate, exchangeRatePaise).catch(() => {});
    }
    setForeignTotalCents?.(fCents);
    if (inrPreviewPaise > 0 && entries.length >= 2) {
      setEntries(entries.map((e, idx) => (idx < 2 ? { ...e, amountPaise: inrPreviewPaise } : e)));
    }
  };

  return (
    <div className="bg-app border border-line rounded-lg p-3 flex flex-wrap items-center gap-3 text-xs font-mono">
      <div className="flex items-center gap-1.5 text-accent font-bold">
        <Globe className="w-4 h-4" />
        <span>Multi-Currency</span>
      </div>

      <select
        aria-label="Voucher currency"
        value={currencyCode}
        onChange={(e) => handleSelectCurrency(e.target.value)}
        className="bg-surface border border-line rounded px-2 py-1 text-fg font-bold"
      >
        {currencies.map((c) => (
          <option key={c.code} value={c.code}>{c.code} ({c.symbol})</option>
        ))}
      </select>

      {currencyCode !== 'INR' && (
        <>
          <div className="flex items-center gap-1.5">
            <span className="text-fg-muted">Rate (₹ / 1 {currencyCode}):</span>
            <NumericTextInput
              maxDecimals={2}
              aria-label="Exchange rate rupees"
              value={rateRupees}
              onChange={(e) => setExchangeRatePaise?.(Math.max(1, rupeesToPaise(e.target.value || '1')))}
              className="w-24 bg-surface border border-line rounded px-2 py-1 text-fg text-right"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-fg-muted">Foreign Amt ({currencyCode}):</span>
            <NumericTextInput
              maxDecimals={2}
              aria-label="Foreign amount"
              value={foreignInput}
              onChange={(e) => setForeignInput(e.target.value)}
              placeholder="100.00"
              className="w-28 bg-surface border border-line rounded px-2 py-1 text-fg text-right"
            />
          </div>

          <span className="text-fg-muted">
            INR Base: <strong className="text-success">{formatPaise(inrPreviewPaise)}</strong>
          </span>

          <button
            type="button"
            onClick={() => void handleApplyForex()}
            className="px-2.5 py-1 rounded bg-accent text-accent-fg font-bold flex items-center gap-1"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Convert to INR</span>
          </button>
        </>
      )}
    </div>
  );
};
