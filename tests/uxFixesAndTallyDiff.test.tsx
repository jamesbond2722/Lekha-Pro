// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { getReportDefinition } from '../electron/engine/reports/reportDefRegistry';
import { parseTallyXmlInNode } from '../electron/engine/tallyNodeXmlParser';
import { parseTallyAmount } from '../src/services/tallyVoucherXmlParser';
import { ReportConfigProvider, useReportConfig } from '../src/context/ReportConfigContext';
import { ReportF12Modal } from '../src/components/reports/ReportF12Modal';
import { buildBalancedNewRow, autoBalanceLedgerRow } from '../src/components/vouchers/voucherGridHelpers';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    setActiveView: vi.fn(),
    activeCompany: { id: 'c1', name: 'Test Co' }
  })
}));

describe('UX Polish, Bills Outstanding Fix, Keyboard F12 & Tally Balance Precision', () => {
  it('loads bills_outstanding report definition without Report definition not found error', () => {
    const def = getReportDefinition('bills_outstanding');
    expect(def).not.toBeNull();
    expect(def?.id).toBe('bills_outstanding');
    expect(def?.source).toBe('bills_outstanding');
  });

  it('ignores nested BILLALLOCATIONS.LIST and BANKALLOCATIONS.LIST when reading Tally ledger opening balances & amounts, and preserves -₹ minus sign', () => {
    expect(parseTallyAmount('-₹ 12,34,567.89')).toBe(-1234567.89);

    const xml = `
      <ENVELOPE><BODY><IMPORTDATA><REQUESTDATA><TALLYMESSAGE>
        <LEDGER NAME="Alpha Debtor">
          <PARENT>Sundry Debtors</PARENT>
          <BILLALLOCATIONS.LIST>
            <NAME>BILL-01</NAME>
            <OPENINGBALANCE>-1000.00</OPENINGBALANCE>
          </BILLALLOCATIONS.LIST>
          <BILLALLOCATIONS.LIST>
            <NAME>BILL-02</NAME>
            <OPENINGBALANCE>-4000.00</OPENINGBALANCE>
          </BILLALLOCATIONS.LIST>
          <OPENINGBALANCE>-5000.00</OPENINGBALANCE>
        </LEDGER>
        <LEDGER NAME="Capital Reserve">
          <PARENT>Capital Account</PARENT>
          <OPENINGBALANCE>5000.00</OPENINGBALANCE>
        </LEDGER>
        <VOUCHER VCHTYPE="Payment">
          <DATE>20220405</DATE>
          <VOUCHERNUMBER>PAY-1</VOUCHERNUMBER>
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Alpha Debtor</LEDGERNAME>
            <BILLALLOCATIONS.LIST>
              <NAME>BILL-01</NAME>
              <AMOUNT>-500.00</AMOUNT>
            </BILLALLOCATIONS.LIST>
            <AMOUNT>-2500.00</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Cash</LEDGERNAME>
            <BANKALLOCATIONS.LIST>
              <AMOUNT>500.00</AMOUNT>
            </BANKALLOCATIONS.LIST>
            <AMOUNT>2500.00</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
        </VOUCHER>
        <VOUCHER VCHTYPE="Journal">
          <DATE>20220406</DATE>
          <VOUCHERNUMBER>OPT-1</VOUCHERNUMBER>
          <ISOPTIONAL>Yes</ISOPTIONAL>
          <ALLLEDGERENTRIES.LIST><LEDGERNAME>Cash</LEDGERNAME><AMOUNT>-999</AMOUNT></ALLLEDGERENTRIES.LIST>
          <ALLLEDGERENTRIES.LIST><LEDGERNAME>Capital Reserve</LEDGERNAME><AMOUNT>999</AMOUNT></ALLLEDGERENTRIES.LIST>
        </VOUCHER>
      </TALLYMESSAGE></REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>
    `;

    const bundle = parseTallyXmlInNode(xml);
    expect(bundle.ledgers.find((l) => l.name === 'Alpha Debtor')?.openingBalancePaise).toBe(500000);
    expect(bundle.ledgers.find((l) => l.name === 'Alpha Debtor')?.openingBalanceType).toBe('Dr');
    expect(bundle.openingDrPaise).toBe(500000);
    expect(bundle.openingCrPaise).toBe(500000);
    // Optional voucher is preserved with isOptional=true; regular posted Payment reads 2500.00 (not 500.00 from nested allocations)
    const postedVouchers = bundle.vouchers.filter((v) => !v.isOptional);
    expect(postedVouchers).toHaveLength(1);
    expect(bundle.vouchers.filter((v) => v.isOptional)).toHaveLength(1);
    expect(postedVouchers[0].totalAmountPaise).toBe(250000);
    expect(bundle.unbalancedVouchers).toHaveLength(0);
  });

  it('auto-balances vertical Dr/Cr voucher rows cleanly for rapid keyboard entry', () => {
    const entries = [
      { id: '1', ledgerId: 'cash', ledgerName: 'Cash', type: 'Dr' as const, amountPaise: 31093800 },
      { id: '2', ledgerId: 'party', ledgerName: 'Customer', type: 'Dr' as const, amountPaise: 0 }
    ];
    const balanced = autoBalanceLedgerRow(entries, 1);
    expect(balanced[1].type).toBe('Cr');
    expect(balanced[1].amountPaise).toBe(31093800);

    const extra = buildBalancedNewRow([entries[0]], 'p2', 'Expense');
    expect(extra.type).toBe('Cr');
    expect(extra.amountPaise).toBe(31093800);
  });

  it('supports Tally-style ArrowDown, Y/N, and Enter keys inside ReportF12Modal', () => {
    const Harness: React.FC = () => {
      const ctx = useReportConfig();
      return (
        <div>
          <button type="button" onClick={() => ctx.openF12('trialBalance')}>OpenF12</button>
          <ReportF12Modal />
        </div>
      );
    };

    render(
      <ReportConfigProvider>
        <Harness />
      </ReportConfigProvider>
    );

    fireEvent.click(screen.getByText('OpenF12'));
    const openingSwitch = screen.getByRole('switch', { name: /Show Opening Balances/i });
    openingSwitch.focus();
    expect(openingSwitch.getAttribute('aria-checked')).toBe('false');

    fireEvent.keyDown(openingSwitch, { key: 'y' });
    expect(openingSwitch.getAttribute('aria-checked')).toBe('true');

    // Focus moved to next row automatically; focus back and press 'n'
    openingSwitch.focus();
    fireEvent.keyDown(openingSwitch, { key: 'n' });
    expect(openingSwitch.getAttribute('aria-checked')).toBe('false');

    // Enter also toggles Yes/No cleanly
    openingSwitch.focus();
    fireEvent.keyDown(openingSwitch, { key: 'Enter' });
    expect(openingSwitch.getAttribute('aria-checked')).toBe('true');
  });
});
