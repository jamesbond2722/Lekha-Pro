// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { UniversalReportView } from '../src/components/reports/UniversalReportView';
import { IcaiVerticalProfitAndLoss } from '../src/components/reports/IcaiVerticalProfitAndLoss';
import * as reportService from '../src/services/reportService';

vi.mock('../src/context/AppContext', async () => {
  const actual = await vi.importActual<any>('../src/context/AppContext');
  return {
    ...actual,
    useApp: () => ({
      activeCompany: { id: 'c1', name: 'Comparative Trading Co', financialYearStart: '2026-04-01' },
      activeTab: { id: 'tab_bills', view: 'universalReport', metadata: { reportId: 'bills_outstanding' } },
      vouchers: [],
      currentDate: '2026-06-15',
      periodFrom: '2026-04-01',
      periodTo: '2026-06-15',
      openTab: vi.fn(),
      closeTab: vi.fn(),
      openVoucherModal: vi.fn()
    })
  };
});

describe('Phase 6 UI: Outstanding Filters, Payment Reminders & ICAI P&L Ledger Drilldown', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    (globalThis as any).ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });
  afterEach(() => cleanup());

  it('filters Receivables vs Payables & Overdue bills and generates customer reminder notice', async () => {
    vi.spyOn(reportService, 'fetchReportDefinition').mockResolvedValue({
      id: 'bills_outstanding',
      title: 'Bills Outstanding (Bill-by-Bill)',
      category: 'accounting',
      source: 'bills_outstanding',
      params: [],
      columns: [
        { key: 'partyName', label: 'Party Ledger', type: 'text', align: 'left', width: 200 },
        { key: 'refName', label: 'Bill Ref No', type: 'text', align: 'left', width: 140 },
        { key: 'overdueDays', label: 'Overdue (d)', type: 'number', align: 'right', width: 95 },
        { key: 'type', label: 'Dr/Cr', type: 'badge', align: 'center', width: 75 },
        { key: 'pendingPaise', label: 'Pending Balance', type: 'money', align: 'right', width: 140, total: true }
      ]
    } as any);
    vi.spyOn(reportService, 'fetchReportViews').mockResolvedValue([]);
    vi.spyOn(reportService, 'executeReportQuery').mockResolvedValue({
      def: {} as any,
      rows: [
        { id: '1', partyId: 'p1', partyName: 'Alpha Retail', refName: 'INV-001', overdueDays: 22, type: 'Dr', pendingPaise: 500000 },
        { id: '2', partyId: 'p2', partyName: 'Beta Current', refName: 'INV-002', overdueDays: 0, type: 'Dr', pendingPaise: 250000 },
        { id: '3', partyId: 'p3', partyName: 'Gamma Vendor', refName: 'PUR-009', overdueDays: 10, type: 'Cr', pendingPaise: 800000 }
      ],
      totals: { pendingPaise: 1550000 },
      metadata: { reportId: 'bills_outstanding', title: 'Bills Outstanding', generatedAt: '', recordCount: 3 }
    });

    render(<UniversalReportView reportId="bills_outstanding" />);
    expect(await screen.findByText('Alpha Retail')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Receivables \(Dr\)/i }));
    expect(screen.queryByText('Gamma Vendor')).toBeNull();
    expect(screen.getByText('Beta Current')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Overdue Only/i }));
    expect(screen.queryByText('Beta Current')).toBeNull();
    expect(screen.getByText('Alpha Retail')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Payment Reminder/i }));
    expect(await screen.findByText(/Receivable Payment Reminder Notice/i)).toBeTruthy();
    expect(screen.getByText(/Pending Bill Ref: INV-001/i)).toBeTruthy();
  });

  it('renders Previous Period comparative figures and Detailed View ledger breakdown in ICAI P&L', () => {
    const drillSpy = vi.fn();
    render(
      <IcaiVerticalProfitAndLoss
        lines={[
          {
            lineCode: 'PL.IV.EMP',
            label: 'Employee benefit expenses',
            parentLineCode: 'PL.IV',
            section: 'PL_EXPENSE',
            sortOrder: 42,
            noteNo: null,
            formula: null,
            currentAmountPaise: 5000000,
            previousAmountPaise: 3000000,
            ledgers: [{ name: 'Staff Salaries', amountPaise: 5000000 }]
          }
        ]}
        revenueBasisPaise={40000000}
        onDrillDown={drillSpy}
        cfg={{
          format: 'icai',
          isDetailed: true,
          showPercentages: true,
          showPreviousPeriod: true,
          showStockBreakup: true,
          showZeroLines: false,
          scale: 'actual'
        }}
      />
    );

    expect(screen.getByText('Previous Period')).toBeTruthy();
    expect(screen.getByText('₹30,000.00')).toBeTruthy();
    fireEvent.click(screen.getByText(/Staff Salaries/i));
    expect(drillSpy).toHaveBeenCalledWith(expect.objectContaining({ lineCode: 'PL.IV.EMP' }), 'Staff Salaries');
  });
});
