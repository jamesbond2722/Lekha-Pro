// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AdvancedInventoryView } from '../src/components/inventory/AdvancedInventoryView';
import { VoucherHeader } from '../src/components/vouchers/VoucherHeader';
import { inventoryAdvancedService } from '../src/services/inventoryAdvancedService';
import * as extrasService from '../src/services/voucherExtrasService';

const openVoucherMock = vi.fn();
const refreshDataMock = vi.fn(async () => {});

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Buildwell Ind', state: 'Maharashtra', stateCode: '27' },
    currentDate: '2026-05-15',
    stockItems: [
      { id: 'item_raw', name: 'Raw Sheet', hsnCode: '7208', unitSymbol: 'Kg', currentQty: 50, currentQtyMilli: 50000, minStockLevel: 10 },
      { id: 'item_fg', name: 'Cabinet', hsnCode: '9403', unitSymbol: 'Nos', currentQty: 5, currentQtyMilli: 5000, minStockLevel: 2 }
    ],
    godowns: [{ id: 'godown_main', name: 'Main Godown' }],
    openVoucherModal: openVoucherMock,
    refreshData: refreshDataMock
  })
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  openVoucherMock.mockReset();
});

describe('Phase 19 UI: Orders, Price Levels & Manufacturing BOM', () => {
  it('shows VoucherTypeBar on Sales and keeps Orders dropdown on general accounting VoucherHeader', () => {
    const changeVoucherType = vi.fn();
    const mockForm: any = {
      activeCompany: { name: 'Buildwell Ind' },
      activeType: 'Sales',
      changeVoucherType,
      isVisualMode: true,
      setIsVisualMode: vi.fn(),
      invoiceMode: 'item',
      setInvoiceMode: vi.fn(),
      isOptional: false,
      setIsOptional: vi.fn(),
      isPostDated: false,
      setIsPostDated: vi.fn(),
      instrumentType: 'Cash',
      setInstrumentType: vi.fn(),
      onClose: vi.fn(),
      voucherNumber: 'SL-1',
      setVoucherNumber: vi.fn(),
      voucherDate: '2026-05-15',
      setVoucherDate: vi.fn(),
      referenceNo: '',
      setReferenceNo: vi.fn(),
      isInterState: false
    };

    const { rerender } = render(<VoucherHeader form={mockForm} />);
    const salesBtn = screen.getByRole('button', { name: /Sales/i });
    expect(salesBtn.className).toContain('bg-accent');
    expect(screen.getByLabelText('Order or quote voucher type')).toBeTruthy();

    rerender(<VoucherHeader form={{ ...mockForm, activeType: 'Journal' }} />);
    const orderSelect = screen.getByLabelText('Order or quote voucher type');
    fireEvent.change(orderSelect, { target: { value: 'Sales Order' } });
    expect(changeVoucherType).toHaveBeenCalledWith('Sales Order');
  });

  it('supports Orders & Quotes, Price Levels & Manufacturing BOM tabs in AdvancedInventoryView', async () => {
    vi.spyOn(inventoryAdvancedService, 'getBatchStockReport').mockResolvedValue([]);
    vi.spyOn(inventoryAdvancedService, 'getTransfers').mockResolvedValue([]);
    vi.spyOn(extrasService, 'fetchPendingOrders').mockResolvedValue([
      {
        id: 'so_1',
        voucher_number: 'SO-101',
        voucher_type: 'Sales Order',
        date: '2026-05-10',
        party_name: 'Mehta Co',
        total_paise: 100000,
        items: [{ itemName: 'Cabinet', pendingQtyMilli: 5000 }]
      }
    ]);
    vi.spyOn(extrasService, 'fetchPriceLevels').mockResolvedValue([{ id: 'pl_1', name: 'Wholesale' }]);
    vi.spyOn(extrasService, 'fetchPriceListItems').mockResolvedValue([]);
    const saveSlabSpy = vi.spyOn(extrasService, 'savePriceListItem').mockResolvedValue({});
    vi.spyOn(inventoryAdvancedService, 'listBoms').mockResolvedValue([
      { id: 'bom_1', itemId: 'item_fg', itemName: 'Cabinet', name: 'Std BOM', version: 1, outputQtyMilli: 1000, lines: [], byproducts: [] }
    ]);
    const execMfgSpy = vi.spyOn(inventoryAdvancedService, 'executeManufacturing').mockResolvedValue({
      voucherId: 'v_mfg',
      totalCostPaise: 25000,
      unitRatePaise: 25000
    });

    render(<AdvancedInventoryView />);

    fireEvent.click(screen.getByRole('button', { name: 'Orders & Quotes' }));
    await waitFor(() => expect(screen.getByText('SO-101')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Convert to Invoice' }));
    expect(openVoucherMock).toHaveBeenCalledWith(
      'Sales',
      undefined,
      expect.objectContaining({ sourceVoucherId: 'so_1', referenceNo: 'SO-101' })
    );

    fireEvent.click(screen.getByRole('button', { name: 'Price Levels' }));
    await waitFor(() => expect(screen.getByLabelText('Select price level')).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Slab rate rupees'), { target: { value: '150' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Rate' }));
    await waitFor(() => expect(saveSlabSpy).toHaveBeenCalledWith(expect.objectContaining({ ratePaise: 15000 })));

    fireEvent.click(screen.getByRole('button', { name: 'Manufacturing BOM' }));
    await waitFor(() => expect(screen.getByLabelText('Select BOM to manufacture')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Execute Production' }));
    await waitFor(() => expect(execMfgSpy).toHaveBeenCalled());
  });
});
