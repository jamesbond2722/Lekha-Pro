// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AdvancedInventoryView } from '../src/components/inventory/AdvancedInventoryView';
import { inventoryAdvancedService } from '../src/services/inventoryAdvancedService';

vi.mock('../src/context/AppContext', async () => {
  const actual = await vi.importActual<any>('../src/context/AppContext');
  return {
    ...actual,
    useApp: () => ({
      ledgers: [],
      godowns: [{ id: 'g1', name: 'Main Warehouse' }],
      stockItems: [
        { id: 'item_1', name: 'Paracetamol 500mg', hsnCode: '3004', unitSymbol: 'Box', currentQty: 5, minStockLevel: 10, standardPurchasePricePaise: 5000 }
      ],
      vouchers: [],
      currentDate: '2026-04-15',
      refreshData: vi.fn().mockResolvedValue(undefined),
      openVoucherModal: vi.fn(),
      setActiveView: vi.fn()
    })
  };
});

describe('Phase 5 UI: Batch Expiry Filter, FEFO Check, Physical Stock & Valuation Tabs', () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => cleanup());

  it('filters expired batches, creates batch, runs FEFO check & generates shortage PO', async () => {
    vi.spyOn(inventoryAdvancedService, 'getBatchStockReport').mockResolvedValue([
      { batchId: 'b_ok', batchNo: 'B-FRESH', itemId: 'item_1', godownId: 'g1', currentQtyMilli: 10000, expiryDate: '2026-12-31', mrpPaise: 6000, isExpired: false, daysToExpiry: 260 },
      { batchId: 'b_exp', batchNo: 'B-OLD', itemId: 'item_1', godownId: 'g1', currentQtyMilli: 2000, expiryDate: '2026-03-01', mrpPaise: 6000, isExpired: true, daysToExpiry: -45 }
    ]);
    vi.spyOn(inventoryAdvancedService, 'getTransfers').mockResolvedValue([]);
    vi.spyOn(inventoryAdvancedService, 'getReorderAlerts').mockResolvedValue([]);
    const fefoSpy = vi.spyOn(inventoryAdvancedService, 'getFefoBatches').mockResolvedValue({
      allocations: [{ batchId: 'b_ok', batchNo: 'B-FRESH', expiryDate: '2026-12-31', qtyMilli: 10000 }],
      fulfilledQtyMilli: 10000,
      shortageQtyMilli: 0
    });
    vi.spyOn(inventoryAdvancedService, 'getAvailableSerials').mockResolvedValue(['SN-001']);
    vi.spyOn(inventoryAdvancedService, 'getWarrantyExpiryList').mockResolvedValue([]);
    const poSpy = vi.spyOn(inventoryAdvancedService, 'generateShortagesPo').mockResolvedValue([{ itemId: 'item_1', itemName: 'Paracetamol 500mg', qtyMilli: 5000, ratePaise: 5000 }]);

    render(<AdvancedInventoryView />);
    expect(await screen.findByText('B-FRESH')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Expired Only/i }));
    expect(screen.queryByText('B-FRESH')).toBeNull();
    expect(screen.getByText('B-OLD')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /FEFO & Serial Check/i }));
    fireEvent.click(screen.getByRole('button', { name: /Suggest FEFO & Serials/i }));
    expect(await screen.findByText(/SN-001/i)).toBeTruthy();
    expect(fefoSpy).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Reorder Alerts/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate Shortages PO Draft/i }));
    expect(poSpy).toHaveBeenCalled();
  }, 15000);

  it('records physical stock verification and inspects FIFO vs Weighted Avg & Recalculate COGS', async () => {
    vi.spyOn(inventoryAdvancedService, 'getBatchStockReport').mockResolvedValue([]);
    vi.spyOn(inventoryAdvancedService, 'getTransfers').mockResolvedValue([]);
    vi.spyOn(inventoryAdvancedService, 'getReorderAlerts').mockResolvedValue([]);
    vi.spyOn(inventoryAdvancedService, 'generateCountSheet').mockResolvedValue([
      { itemId: 'item_1', itemName: 'Paracetamol 500mg', unitSymbol: 'Box', systemQtyMilli: 5000 }
    ]);
    vi.spyOn(inventoryAdvancedService, 'getPhysicalDiscrepancies').mockResolvedValue([]);
    const pscSpy = vi.spyOn(inventoryAdvancedService, 'recordPhysicalCount').mockResolvedValue({
      id: 'psc1', godown_id: 'g1', item_id: 'item_1', count_date: '2026-04-15',
      system_qty_milli: 5000, physical_qty_milli: 4000, variance_qty_milli: -1000,
      reason_code: 'damage', adjustment_voucher_id: 'vch_adj_1', verified_by: null, created_at: ''
    });

    vi.spyOn(inventoryAdvancedService, 'getTotalClosingStock').mockResolvedValue(250000);
    vi.spyOn(inventoryAdvancedService, 'computeValuationFifo').mockResolvedValue({
      itemId: 'item_1', valuationMethod: 'FIFO', closingQtyMilli: 5000, closingValuePaise: 250000, effectiveUnitRatePaise: 50000, totalCogsPaise: 0,
      remainingLots: [{ movementId: 'm1', date: '2026-04-01', qtyRemainingMilli: 5000, ratePaise: 50000 }]
    });
    vi.spyOn(inventoryAdvancedService, 'computeValuationWeightedAvg').mockResolvedValue({
      itemId: 'item_1', valuationMethod: 'WEIGHTED_AVG', closingQtyMilli: 5000, closingValuePaise: 250000, effectiveUnitRatePaise: 50000, totalCogsPaise: 0
    });
    vi.spyOn(inventoryAdvancedService, 'computeAbc').mockResolvedValue([]);
    vi.spyOn(inventoryAdvancedService, 'getSlowMoving').mockResolvedValue([]);
    const recalcSpy = vi.spyOn(inventoryAdvancedService, 'recalculateCogs').mockResolvedValue({ updatedOutMovementsCount: 2, newCogsPaise: 100000 });

    render(<AdvancedInventoryView />);

    // Physical Stock tab
    fireEvent.click(screen.getByRole('button', { name: /Physical Stock/i }));
    const qtyInput = await screen.findByLabelText(/Physical qty Paracetamol 500mg/i);
    fireEvent.change(qtyInput, { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: /Verify/i }));
    expect(pscSpy).toHaveBeenCalledWith(expect.objectContaining({ itemId: 'item_1', physicalQtyMilli: 4000, autoCreateAdjustmentVoucher: true }));

    // Valuation & Analytics tab
    fireEvent.click(screen.getByRole('button', { name: /Valuation & Analytics/i }));
    expect(await screen.findByText(/Remaining FIFO Stock Lots/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Recalculate COGS/i }));
    expect(recalcSpy).toHaveBeenCalled();
  });
});
