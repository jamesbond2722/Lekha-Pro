// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CreateStockItemForm } from '../src/components/masters/CreateStockItemForm';
import { handleHorizontalTabKeyDown } from '../src/utils/tabKeyboardNav';
import { GstHubView } from '../src/components/gst/GstHubView';

const mockSetActiveView = vi.fn();
const mockQuery = vi.fn(async (op: string) => {
  if (op === 'godown:getOpeningBalances') {
    return [{ godown_id: 'gd_1', opening_qty_milli: 2500, opening_rate_paise: 15000 }];
  }
  return [];
});

vi.mock('../src/services/storage', () => ({
  getLekhaDb: () => ({ query: mockQuery })
}));

vi.mock('../src/services/gstService', () => ({
  gstService: {
    generateGstr1: vi.fn().mockResolvedValue(null),
    generateGstr3b: vi.fn().mockResolvedValue(null),
    runHealthChecks: vi.fn().mockResolvedValue([]),
    getGstr2bReconciliations: vi.fn().mockResolvedValue([]),
    getSalesSeriesGaps: vi.fn().mockResolvedValue([]),
    getAuditComparison: vi.fn().mockResolvedValue(null),
    getCompanyRegistrations: vi.fn().mockResolvedValue([]),
    listGstRates: vi.fn().mockResolvedValue([])
  }
}));

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Test Co', gstin: '29ABCDE1234F1Z5' },
    currentDate: '2026-04-15',
    setActiveView: mockSetActiveView,
    units: [{ id: 'unit_pcs', name: 'Pieces', symbol: 'Pcs', isCompound: false }],
    stockGroups: [],
    categories: [],
    godowns: [{ id: 'gd_1', name: 'Main Location' }],
    saveStockItem: vi.fn(),
    saveItemGodownBalances: vi.fn()
  })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase 5: Godown opening hydration & hub keyboard parity', () => {
  it('CreateStockItemForm loads existing per-godown opening balances when editing an item', async () => {
    render(
      <CreateStockItemForm
        itemToEdit={{
          id: 'itm_1',
          companyId: 'c1',
          name: 'Copper Wire',
          unitId: 'unit_pcs',
          unitSymbol: 'Pcs',
          hsnCode: '7408',
          gstRatePercent: 18,
          openingQty: 2.5,
          openingQtyMilli: 2500,
          openingRatePaise: 15000,
          openingValuePaise: 37500,
          currentQty: 2.5,
          currentQtyMilli: 2500
        }}
        onCancel={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(mockQuery).toHaveBeenCalledWith('godown:getOpeningBalances', { itemId: 'itm_1' });
    });

    const inputs = screen.getAllByDisplayValue('2.5');
    expect(inputs.length).toBeGreaterThanOrEqual(1);
  });

  it('GstHubView provides a Back button to Home and switches tabs via ArrowRight', () => {
    render(<GstHubView />);
    fireEvent.click(screen.getByTitle('Back to Home (Esc)'));
    expect(mockSetActiveView).toHaveBeenCalledWith('dashboard');

    const gstr1Btn = screen.getByRole('button', { name: /GSTR-1 Outward Supplies/i });
    gstr1Btn.focus();
    fireEvent.keyDown(gstr1Btn.parentElement!, { key: 'ArrowRight' });
    expect(screen.getByRole('button', { name: /GSTR-3B Monthly Return/i }).getAttribute('aria-pressed')).toBe('true');
  });

  it('handleHorizontalTabKeyDown wraps smoothly on ArrowLeft and ArrowRight', () => {
    const onSelect = vi.fn();
    render(
      <div onKeyDown={(e) => handleHorizontalTabKeyDown(e, ['a', 'b', 'c'] as const, 'a', onSelect)}>
        <button data-hub-tab="true" type="button">A</button>
        <button data-hub-tab="true" type="button">B</button>
        <button data-hub-tab="true" type="button">C</button>
      </div>
    );
    const btnA = screen.getByText('A');
    fireEvent.keyDown(btnA, { key: 'ArrowLeft' });
    expect(onSelect).toHaveBeenCalledWith('c');
  });
});
