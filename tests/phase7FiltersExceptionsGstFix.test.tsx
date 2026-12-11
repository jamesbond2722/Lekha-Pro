// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MultiFilterModal } from '../src/components/reports/MultiFilterModal';
import { GstHealthCheckSection } from '../src/components/gst/GstHealthCheckSection';
import { LanguageProvider } from '../src/i18n/LanguageContext';
import { EMPTY_MULTI_FILTER } from '../src/shared/reportMultiFilter';

describe('Phase 7 — Smart Filter Flow, Exception Reports & Actionable GST Diagnostics', () => {
  it('renders Smart Filter with Basic (F5), Multi-Filter (F6), and Negative Stock preset', () => {
    const onApply = vi.fn();
    const onClose = vi.fn();

    render(
      <LanguageProvider>
        <MultiFilterModal
          isOpen={true}
          spec={EMPTY_MULTI_FILTER}
          onApply={onApply}
          onClose={onClose}
          fields={[
            { key: 'particulars', label: 'Stock Item Name' },
            { key: 'closingQty', label: 'Closing Qty' },
            { key: 'hsn', label: 'HSN' }
          ]}
        />
      </LanguageProvider>
    );

    fireEvent.click(screen.getByText('F5: Basic Filter'));
    const negPreset = screen.getByText('Negative Stock (< 0)');
    fireEvent.click(negPreset);
    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({
        rules: [expect.objectContaining({ field: 'closingQty', operator: 'lt', value: '0' })]
      })
    );
  });

  it('renders Quick Fix and Edit Ledger buttons on GST Health Check cards', () => {
    const onQuickFix = vi.fn();
    const onEditLedger = vi.fn();

    render(
      <GstHealthCheckSection
        issues={[
          {
            checkId: 'TAX_LEDGER_ZERO_RATE',
            ledgerId: 'led_cgst_9',
            entityName: 'CGST @9%',
            suggestedRateBp: 900,
            severity: 'INFO',
            title: 'Tax Ledger without Defined Rate',
            description: 'Tax ledger "CGST @9%" has 0% or undefined tax rate.',
            count: 1
          }
        ]}
        reconciliationStatus={{ matchedCount: 0, unmatchedCount: 0, differencePaise: 0 }}
        onQuickFixTaxLedger={onQuickFix}
        onEditLedger={onEditLedger}
      />
    );

    fireEvent.click(screen.getByText('Quick Fix (Set 9%)'));
    expect(onQuickFix).toHaveBeenCalledWith('led_cgst_9', 900);

    fireEvent.click(screen.getByText('Edit Ledger'));
    expect(onEditLedger).toHaveBeenCalledWith('led_cgst_9');
  });
});
