// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { recalculateStockVoucherEntries, computeRoundOffPaise } from '../src/components/vouchers/voucherTaxRecalculator';
import { BillAllocationModal } from '../src/components/vouchers/BillAllocationModal';
import { CostCentreModal } from '../src/components/vouchers/CostCentreModal';
import { InvoiceChargesSection } from '../src/components/vouchers/InvoiceChargesSection';
import { VoucherStockGrid } from '../src/components/vouchers/VoucherStockGrid';
import * as extrasService from '../src/services/voucherExtrasService';

vi.mock('../src/context/AppContext', async () => {
  const actual = await vi.importActual<any>('../src/context/AppContext');
  return {
    ...actual,
    useApp: () => ({
      groups: [{ id: 'g_exp', name: 'Indirect Expenses', nature: 'Expense', affectsGrossProfit: false }],
      ledgers: [
        { id: 'led_party', name: 'ABC Traders', groupId: 'g_deb', groupName: 'Sundry Debtors' },
        { id: 'led_sales', name: 'Sales A/c', groupId: 'grp_sales_accounts' },
        { id: 'led_freight', name: 'Freight Charges', groupId: 'g_exp' },
        { id: 'led_round', name: 'Round Off', groupId: 'g_exp' }
      ],
      pluginSettings: { drCrLabelMode: 'DrCr', autoNarration: true }
    })
  };
});

describe('Phase 12 UI: Bills, Charges, Round-off, Discount & Cost Centres', () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => cleanup());

  it('recalculates stock entries with additional charges, negative discount, GST & balanced round-off', () => {
    const ledgers: any[] = [
      { id: 'p1', name: 'ABC Traders', groupId: 'grp_sundry_debtors' },
      { id: 's1', name: 'Sales A/c', groupId: 'grp_sales_accounts' },
      { id: 'cgst', name: 'CGST Output', groupId: 'grp_duties' },
      { id: 'sgst', name: 'SGST Output', groupId: 'grp_duties' },
      { id: 'fr', name: 'Freight', groupId: 'grp_exp' },
      { id: 'ro', name: 'Round Off', groupId: 'grp_exp' }
    ];
    const stockEntries: any[] = [
      { id: 'se1', itemId: 'i1', itemName: 'Widget', hsnCode: '8471', qty: 1, unitSymbol: 'Nos', ratePaise: 10035, amountPaise: 10035, gstRatePercent: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalPaise: 10035 }
    ];
    const charges: any[] = [
      { id: 'c1', ledgerId: 'fr', ledgerName: 'Freight', amountPaise: 500, gstRateBp: 1800, taxableFlag: true }
    ];
    const res = recalculateStockVoucherEntries('Sales', stockEntries, 'p1', false, ledgers, charges, 'nearest', 'ro');
    expect(res).not.toBeNull();
    // 10035 + 500 + 90 (18% GST on 500) = 10625 -> nearest rupee = 10600 (roundOff = -25)
    expect(computeRoundOffPaise(10625, 'nearest')).toBe(-25);
    expect(res!.roundOffPaise).toBe(-25);
    const totalDr = res!.entries.filter((e) => e.type === 'Dr').reduce((s, e) => s + e.amountPaise, 0);
    const totalCr = res!.entries.filter((e) => e.type === 'Cr').reduce((s, e) => s + e.amountPaise, 0);
    expect(totalDr).toBe(totalCr);
    expect(res!.entries[0].amountPaise).toBe(10600);
  });

  it('BillAllocationModal loads pending bills, applies FIFO AgstRef, and saves refs', async () => {
    vi.spyOn(extrasService, 'fetchPendingBills').mockResolvedValue([
      { refName: 'INV-01', date: '2024-04-05', pendingPaise: 30000, dueDate: '2024-05-05' },
      { refName: 'INV-02', date: '2024-04-10', pendingPaise: 50000, dueDate: '2024-05-10' }
    ]);
    const onSaveRefs = vi.fn();
    render(
      <BillAllocationModal
        isOpen={true}
        onClose={vi.fn()}
        ledgerId="led_party"
        ledgerName="ABC Traders"
        entryType="Cr"
        entryAmountPaise={45000}
        voucherDate="2024-05-01"
        defaultRefName="RCPT-1"
        existingRefs={[]}
        onSaveRefs={onSaveRefs}
      />
    );
    const fifoBtn = await screen.findByRole('button', { name: /Auto-Fill FIFO/i });
    fireEvent.click(fifoBtn);
    fireEvent.click(screen.getByRole('button', { name: /Apply Bills/i }));
    expect(onSaveRefs).toHaveBeenCalledWith([
      expect.objectContaining({ refType: 'AgstRef', refName: 'INV-01', amountPaise: 30000 }),
      expect.objectContaining({ refType: 'AgstRef', refName: 'INV-02', amountPaise: 15000 })
    ]);
  });

  it('CostCentreModal creates a Cost Centre inline and saves allocation', async () => {
    vi.spyOn(extrasService, 'fetchCostCentres')
      .mockResolvedValueOnce([])
      .mockResolvedValue([{ id: 'cc_1', name: 'Project Alpha', kind: 'project' }]);
    vi.spyOn(extrasService, 'createCostCentre').mockResolvedValue({ id: 'cc_1', name: 'Project Alpha', kind: 'project' });
    const onSaveAllocs = vi.fn();

    render(
      <CostCentreModal
        isOpen={true}
        onClose={vi.fn()}
        entryIndex={0}
        ledgerName="Travel Expense"
        entryAmountPaise={25000}
        existingAllocs={[]}
        onSaveAllocs={onSaveAllocs}
      />
    );

    const input = screen.getByPlaceholderText(/New Cost Centre name/i);
    fireEvent.change(input, { target: { value: 'Project Alpha' } });
    fireEvent.click(screen.getByRole('button', { name: /Create & Add/i }));
    await waitFor(() => expect(screen.getByDisplayValue('Project Alpha (project)') || screen.getByText(/Project Alpha/i)).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Save Allocation/i }));
    expect(onSaveAllocs).toHaveBeenCalledWith([
      expect.objectContaining({ entryIndex: 0, costCentreId: 'cc_1', amountPaise: 25000 })
    ]);
  });

  it('VoucherStockGrid Disc % input updates stock entry discountPercent & InvoiceChargesSection changes round-off', () => {
    const handleUpdateStockEntry = vi.fn();
    const fakeForm: any = {
      activeType: 'Sales',
      ledgers: [{ id: 'led_party', name: 'ABC Traders', groupId: 'g_deb', groupName: 'Sundry Debtors' }],
      groups: [{ id: 'g_deb', name: 'Sundry Debtors', nature: 'Asset' }],
      stockItems: [{ id: 'i1', name: 'Laptop', hsnCode: '8471', unitSymbol: 'Nos', currentQty: 10, gstRatePercent: 18 }],
      openMasterModal: vi.fn(),
      partyLedgerId: 'led_party',
      setPartyLedgerId: vi.fn(),
      billReferences: [],
      entries: [],
      isInterState: false,
      stockEntries: [{ id: 's1', itemId: 'i1', itemName: 'Laptop', hsnCode: '8471', qty: 1, unitSymbol: 'Nos', ratePaise: 100000, amountPaise: 100000, discountPercent: 0, gstRatePercent: 18, cgstPaise: 9000, sgstPaise: 9000, igstPaise: 0, totalPaise: 118000 }],
      handleAddStockItem: vi.fn(),
      handleUpdateStockEntry,
      handleRemoveStockEntry: vi.fn(),
      handleSave: vi.fn()
    };
    render(<VoucherStockGrid form={fakeForm} />);
    expect(screen.queryByLabelText('Discount percent')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Godown \/ Batch \/ Disc/i }));
    fireEvent.change(screen.getByLabelText('Discount percent'), { target: { value: '10' } });
    expect(handleUpdateStockEntry).toHaveBeenCalledWith(0, { discountPercent: 10 });

    const onChangeMethod = vi.fn();
    render(
      <InvoiceChargesSection
        ledgers={fakeForm.ledgers}
        charges={[]}
        onChangeCharges={vi.fn()}
        roundOffMethod="none"
        onChangeRoundOffMethod={onChangeMethod}
        roundOffLedgerId=""
        onChangeRoundOffLedgerId={vi.fn()}
        roundOffPaise={0}
        openMasterModal={vi.fn()}
      />
    );
    fireEvent.change(screen.getByLabelText('Round off method'), { target: { value: 'nearest' } });
    expect(onChangeMethod).toHaveBeenCalledWith('nearest');
  });
});
