// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup, act } from '@testing-library/react';

const state = vi.hoisted(() => ({
  app: { activeTab: { id: 'tab_salesHub', metadata: undefined as any }, vouchers: [] as any[], openVoucherModal: vi.fn() },
  flags: { inventory: { enabled: true }, sales_orders: { enabled: true }, purchase_orders: { enabled: true } } as Record<string, { enabled: boolean }>,
  settings: {} as Record<string, string>,
  setAppSetting: vi.fn(async () => ({ success: true })),
  updateFeatureFlag: vi.fn(async () => true),
  insertEditLogEntry: vi.fn(async () => undefined)
}));

vi.mock('../src/context/AppContext', () => ({ useApp: () => state.app }));
vi.mock('../src/services/featureService', () => ({
  fetchFeatureFlags: async () => state.flags,
  fetchFeatureDefinitions: async () => [
    { key: 'inventory', label: 'Inventory' }, { key: 'sales_orders', label: 'Sales Orders' }, { key: 'purchase_orders', label: 'Purchase Orders' }
  ],
  updateFeatureFlag: state.updateFeatureFlag
}));
vi.mock('../src/services/editLogService', () => ({ insertEditLogEntry: state.insertEditLogEntry }));
vi.mock('../src/services/notificationStore', () => ({ pushToast: vi.fn() }));
vi.mock('../src/services/dbBridge', () => ({
  getDbBridge: () => ({ getAppSettings: async () => ({ data: state.settings }), setAppSetting: state.setAppSetting })
}));
vi.mock('../src/components/reports/BillsOutstandingView', () => ({
  BillsOutstandingView: ({ initialTab, embedded }: any) => <div>BILLS {initialTab} {String(embedded)}</div>
}));
vi.mock('../src/components/reports/DayBookView', () => ({
  DayBookView: ({ initialVoucherType, embedded }: any) => <div>DAYBOOK {initialVoucherType} {String(embedded)}</div>
}));
vi.mock('../src/components/scan/ScanBillView', () => ({ ScanBillView: () => <div>SCAN SCREEN</div> }));

import { SalesHubView } from '../src/components/hub/SalesHubView';
import { PurchaseHubView } from '../src/components/hub/PurchaseHubView';
import { HUB_FOCUS_LIST_EVENT } from '../src/components/hub/hubTypes';

const voucher = (id: string, type: string, no: string, extra: any = {}) => ({
  id, voucherType: type, voucherNumber: no, date: '2026-04-10', totalAmountPaise: 12345, narration: '', ...extra
});
const options = () => screen.getAllByRole('option');
const option = (name: string) => options().find((o) => o.textContent?.includes(name))!;

beforeEach(() => {
  cleanup();
  state.app.activeTab = { id: 'tab_hub', metadata: undefined };
  state.app.vouchers = [];
  state.app.openVoucherModal = vi.fn();
  state.flags = { inventory: { enabled: true }, sales_orders: { enabled: true }, purchase_orders: { enabled: true } };
  state.settings = {};
  state.setAppSetting.mockClear();
  state.updateFeatureFlag.mockClear();
  state.insertEditLogEntry.mockClear();
});

describe('Sales Hub screen', () => {
  it('shows all eight sections and opens on Sales Invoice with only Sales vouchers', async () => {
    state.app.vouchers = [voucher('1', 'Sales', 'S-1'), voucher('2', 'Purchase', 'P-1'), voucher('3', 'Credit Note', 'CN-1')];
    render(<SalesHubView />);
    expect(await screen.findByText('S-1')).toBeTruthy();
    expect(options()).toHaveLength(8);
    expect(screen.queryByText('P-1')).toBeNull();
    expect(screen.queryByText('CN-1')).toBeNull();
  });

  it('Credit Note and Receipt sections list their own voucher types', async () => {
    state.app.vouchers = [voucher('1', 'Sales', 'S-1'), voucher('3', 'Credit Note', 'CN-1'), voucher('4', 'Receipt', 'R-1')];
    render(<SalesHubView />);
    await screen.findByText('S-1');
    fireEvent.click(option('Credit Note'));
    expect(await screen.findByText('CN-1')).toBeTruthy();
    expect(screen.queryByText('S-1')).toBeNull();
    fireEvent.click(option('Receipt'));
    expect(await screen.findByText('R-1')).toBeTruthy();
  });

  it('Customers Outstanding opens Bills Outstanding on receivables, inside the hub', async () => {
    render(<SalesHubView />);
    await screen.findAllByRole('option');
    fireEvent.click(option('Customers Outstanding'));
    expect(await screen.findByText('BILLS receivable true')).toBeTruthy();
  });

  it('Sales Register opens the Day Book on Sales, inside the hub', async () => {
    render(<SalesHubView />);
    await screen.findAllByRole('option');
    fireEvent.click(option('Sales Register'));
    expect(await screen.findByText('DAYBOOK Sales true')).toBeTruthy();
  });

  it('restores the remembered section and saves a new choice in app settings, not localStorage', async () => {
    state.settings = { 'hub.lastSection.salesHub': 'salesRegister' };
    const spy = vi.spyOn(Storage.prototype, 'setItem');
    render(<SalesHubView />);
    expect(await screen.findByText('DAYBOOK Sales true')).toBeTruthy();
    fireEvent.click(option('Customers Outstanding'));
    await screen.findByText('BILLS receivable true');
    expect(state.setAppSetting).toHaveBeenCalledWith('hub.lastSection.salesHub', 'customersOutstanding');
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('opens a deep-linked section', async () => {
    state.app.activeTab = { id: 'tab_hub', metadata: { section: 'customersOutstanding' } };
    render(<SalesHubView />);
    expect(await screen.findByText('BILLS receivable true')).toBeTruthy();
  });

  it('works from the keyboard: Down then Enter opens the next section and moves focus into it', async () => {
    render(<SalesHubView />);
    await screen.findAllByRole('option');
    const list = screen.getByRole('listbox');
    list.focus();
    fireEvent.keyDown(list, { key: 'ArrowDown' });
    fireEvent.keyDown(list, { key: 'Enter' });
    const content = list.nextElementSibling as HTMLElement;
    await waitFor(() => expect(document.activeElement).toBe(content));
  });

  it('an embedded screen\'s Back button returns focus to the hub list', async () => {
    render(<SalesHubView />);
    await screen.findAllByRole('option');
    fireEvent.click(option('Sales Register'));
    await screen.findByText('DAYBOOK Sales true');
    const list = screen.getByRole('listbox');
    act(() => { (list.nextElementSibling as HTMLElement).focus(); window.dispatchEvent(new Event(HUB_FOCUS_LIST_EVENT)); });
    expect(document.activeElement).toBe(list);
  });

  it('Sales Order is greyed with "Turn on in Features" when Sales Orders is off; other sections still work', async () => {
    state.flags = { inventory: { enabled: true }, sales_orders: { enabled: false } };
    state.app.vouchers = [voucher('1', 'Sales', 'S-1')];
    render(<SalesHubView />);
    expect(await screen.findByText('S-1')).toBeTruthy();
    expect(option('Sales Order').getAttribute('aria-disabled')).toBe('true');
    expect(option('Sales Invoice').getAttribute('aria-disabled')).not.toBe('true');
    fireEvent.click(option('Sales Order'));
    const btn = await screen.findByRole('button', { name: /Turn on in Features/i });
    fireEvent.click(btn);
    await waitFor(() => expect(state.updateFeatureFlag).toHaveBeenCalledWith('sales_orders', true, 'user'));
    await waitFor(() => expect(state.insertEditLogEntry).toHaveBeenCalled());
  });

  it('Delivery Note is locked when Inventory is off', async () => {
    state.flags = { inventory: { enabled: false }, sales_orders: { enabled: true } };
    render(<SalesHubView />);
    await screen.findAllByRole('option');
    expect(option('Delivery Note').getAttribute('aria-disabled')).toBe('true');
    expect(option('Quotation').getAttribute('aria-disabled')).not.toBe('true');
  });
});

describe('Purchase Hub screen', () => {
  it('shows all eight sections and opens on Purchase Bill with only Purchase vouchers', async () => {
    state.app.vouchers = [voucher('1', 'Purchase', 'P-1'), voucher('2', 'Sales', 'S-1'), voucher('3', 'Debit Note', 'DN-1')];
    render(<PurchaseHubView />);
    expect(await screen.findByText('P-1')).toBeTruthy();
    expect(options()).toHaveLength(8);
    expect(screen.queryByText('S-1')).toBeNull();
  });

  it('Scan Bill (AI) opens the scan screen', async () => {
    render(<PurchaseHubView />);
    await screen.findAllByRole('option');
    fireEvent.click(option('Scan Bill'));
    expect(await screen.findByText('SCAN SCREEN')).toBeTruthy();
  });

  it('Suppliers Outstanding opens Bills Outstanding on payables', async () => {
    render(<PurchaseHubView />);
    await screen.findAllByRole('option');
    fireEvent.click(option('Suppliers Outstanding'));
    expect(await screen.findByText('BILLS payable true')).toBeTruthy();
  });

  it('Purchase Register opens the Day Book on Purchase', async () => {
    render(<PurchaseHubView />);
    await screen.findAllByRole('option');
    fireEvent.click(option('Purchase Register'));
    expect(await screen.findByText('DAYBOOK Purchase true')).toBeTruthy();
  });

  it('Debit Note and Payment list their own types; the remembered section uses its own key', async () => {
    state.app.vouchers = [voucher('1', 'Debit Note', 'DN-1'), voucher('2', 'Payment', 'PAY-1'), voucher('3', 'Purchase', 'P-1')];
    render(<PurchaseHubView />);
    await screen.findByText('P-1');
    fireEvent.click(option('Debit Note'));
    expect(await screen.findByText('DN-1')).toBeTruthy();
    fireEvent.click(option('Payment'));
    expect(await screen.findByText('PAY-1')).toBeTruthy();
    expect(state.setAppSetting).toHaveBeenLastCalledWith('hub.lastSection.purchaseHub', 'payment');
  });

  it('Purchase Order and Receipt Note are locked when their features are off', async () => {
    state.flags = { inventory: { enabled: false }, purchase_orders: { enabled: false } };
    render(<PurchaseHubView />);
    await screen.findAllByRole('option');
    expect(option('Purchase Order').getAttribute('aria-disabled')).toBe('true');
    expect(option('Receipt Note').getAttribute('aria-disabled')).toBe('true');
    expect(option('Purchase Bill').getAttribute('aria-disabled')).not.toBe('true');
  });
});
