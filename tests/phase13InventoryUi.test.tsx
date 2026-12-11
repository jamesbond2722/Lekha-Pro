// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { VoucherStockGrid } from '../src/components/vouchers/VoucherStockGrid';
import { StockJournalGrid } from '../src/components/vouchers/StockJournalGrid';
import { AdvancedInventoryView } from '../src/components/inventory/AdvancedInventoryView';
import { isViewEnabled } from '../src/config/releaseScope';
import { inventoryAdvancedService } from '../src/services/inventoryAdvancedService';

vi.mock('../src/context/AppContext', async () => {
  const actual = await vi.importActual<any>('../src/context/AppContext');
  return {
    ...actual,
    useApp: () => ({
      ledgers: [{ id: 'led_cust', name: 'Metro Mart', groupId: 'grp_debtors', groupName: 'Sundry Debtors' }],
      groups: [{ id: 'grp_debtors', name: 'Sundry Debtors', nature: 'Asset', affectsGrossProfit: false }],
      godowns: [
        { id: 'godown_main', name: 'Main Location' },
        { id: 'g_branch', name: 'Delhi Branch' }
      ],
      stockItems: [
        { id: 'item_1', name: 'Rice Bag', hsnCode: '1006', unitSymbol: 'Kg', currentQty: 5, minStockLevel: 10, standardPurchasePricePaise: 5000 }
      ],
      vouchers: [
        {
          id: 'dn_1', voucherNumber: 'DN-01', voucherType: 'Delivery Note', date: '2024-06-10',
          partyLedgerId: 'led_cust', partyName: 'Metro Mart', isCancelled: false,
          stockEntries: [{ id: 'se1', itemId: 'item_1', itemName: 'Rice Bag', hsnCode: '1006', qty: 3, unitSymbol: 'Kg', ratePaise: 6000, amountPaise: 18000, gstRatePercent: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalPaise: 18000 }]
        }
      ],
      currentDate: '2024-06-15',
      refreshData: vi.fn().mockResolvedValue(undefined),
      openVoucherModal: vi.fn()
    })
  };
});

describe('Phase 13 UI: Godowns, Batches, Stock Journal, Challans & Warehouse Hub', () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => cleanup());

  it('enables inventoryHub in releaseScope', () => {
    expect(isViewEnabled('inventoryHub')).toBe(true);
  });

  it('VoucherStockGrid edits Godown & Batch and links Delivery Note challans into Sales', () => {
    const handleUpdateStockEntry = vi.fn();
    const setSourceVoucherId = vi.fn();
    const setStockEntries = vi.fn();
    const fakeForm: any = {
      activeType: 'Sales',
      ledgers: [{ id: 'led_cust', name: 'Metro Mart', groupId: 'grp_debtors', groupName: 'Sundry Debtors' }],
      groups: [{ id: 'grp_debtors', name: 'Sundry Debtors', nature: 'Asset' }],
      godowns: [{ id: 'godown_main', name: 'Main Location' }, { id: 'g_branch', name: 'Delhi Branch' }],
      stockItems: [{ id: 'item_1', name: 'Rice Bag', hsnCode: '1006', unitSymbol: 'Kg', currentQty: 50, gstRatePercent: 5 }],
      openMasterModal: vi.fn(),
      partyLedgerId: 'led_cust',
      setPartyLedgerId: vi.fn(),
      sourceVoucherId: '',
      setSourceVoucherId,
      setStockEntries,
      billReferences: [],
      entries: [],
      isInterState: false,
      stockEntries: [{ id: 's1', itemId: 'item_1', itemName: 'Rice Bag', hsnCode: '1006', qty: 2, unitSymbol: 'Kg', ratePaise: 6000, amountPaise: 12000, gstRatePercent: 5, cgstPaise: 300, sgstPaise: 300, igstPaise: 0, totalPaise: 12600, godownId: 'godown_main' }],
      handleAddStockItem: vi.fn(),
      handleUpdateStockEntry,
      handleRemoveStockEntry: vi.fn(),
      handleSave: vi.fn()
    };

    render(<VoucherStockGrid form={fakeForm} />);
    expect(screen.queryByLabelText('Line godown')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Godown \/ Batch \/ Disc/i }));
    fireEvent.change(screen.getByLabelText('Line godown'), { target: { value: 'g_branch' } });
    expect(handleUpdateStockEntry).toHaveBeenCalledWith(0, { godownId: 'g_branch' });

    fireEvent.change(screen.getByLabelText('Batch number'), { target: { value: 'B-202' } });
    expect(handleUpdateStockEntry).toHaveBeenCalledWith(0, { batchNo: 'B-202' });

    fireEvent.change(screen.getByLabelText('Link Delivery Note'), { target: { value: 'dn_1' } });
    expect(setSourceVoucherId).toHaveBeenCalledWith('dn_1');
    expect(setStockEntries).toHaveBeenCalledTimes(1);
  });

  it('StockJournalGrid supports Consumption OUT rows & 1-click Mirror Transfer to Destination IN', () => {
    const setStockEntries = vi.fn();
    const fakeForm: any = {
      activeType: 'Stock Journal',
      godowns: [{ id: 'godown_main', name: 'Main Location' }, { id: 'g_branch', name: 'Delhi Branch' }],
      stockItems: [{ id: 'item_1', name: 'Rice Bag', hsnCode: '1006', unitSymbol: 'Kg', standardPurchasePricePaise: 5000 }],
      stockEntries: [{ id: 's1', itemId: 'item_1', itemName: 'Rice Bag', hsnCode: '1006', qty: 2, unitSymbol: 'Kg', ratePaise: 5000, amountPaise: 10000, gstRatePercent: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalPaise: 10000, godownId: 'godown_main', movementType: 'OUT' }],
      setStockEntries
    };
    render(<StockJournalGrid form={fakeForm} />);
    fireEvent.click(screen.getByRole('button', { name: /Mirror Consumption to Destination Godown/i }));
    expect(setStockEntries).toHaveBeenCalledWith([
      expect.objectContaining({ movementType: 'OUT', godownId: 'godown_main' }),
      expect.objectContaining({ movementType: 'IN', godownId: 'g_branch' })
    ]);
  });

  it('AdvancedInventoryView loads batches, transfers & reorder alerts from inventoryAdvancedService', async () => {
    vi.spyOn(inventoryAdvancedService, 'getBatchStockReport').mockResolvedValue([
      { batchId: 'b1', batchNo: 'B-99', itemId: 'item_1', godownId: 'godown_main', currentQtyMilli: 5000, expiryDate: '2024-06-20', mrpPaise: 5000, isExpired: false, daysToExpiry: 5 }
    ]);
    vi.spyOn(inventoryAdvancedService, 'getTransfers').mockResolvedValue([]);

    render(<AdvancedInventoryView />);
    expect(await screen.findByText('B-99')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reorder Alerts/i }));
    expect(screen.getByText(/Rice Bag/i)).toBeTruthy();
  });
});
