// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup, act } from '@testing-library/react';

const state = vi.hoisted(() => ({
  app: { activeTab: { id: 'tab_stockHub', metadata: undefined as any }, vouchers: [] as any[], openVoucherModal: vi.fn() },
  flags: { inventory: { enabled: true } } as Record<string, { enabled: boolean }>,
  settings: {} as Record<string, string>,
  setAppSetting: vi.fn(async () => ({ success: true })),
  updateFeatureFlag: vi.fn(async () => true),
  insertEditLogEntry: vi.fn(async () => undefined)
}));

vi.mock('../src/context/AppContext', () => ({ useApp: () => state.app }));
vi.mock('../src/services/featureService', () => ({
  fetchFeatureFlags: async () => state.flags,
  fetchFeatureDefinitions: async () => [{ key: 'inventory', label: 'Inventory' }],
  updateFeatureFlag: state.updateFeatureFlag
}));
vi.mock('../src/services/editLogService', () => ({ insertEditLogEntry: state.insertEditLogEntry }));
vi.mock('../src/services/notificationStore', () => ({ pushToast: vi.fn() }));
vi.mock('../src/services/dbBridge', () => ({
  getDbBridge: () => ({ getAppSettings: async () => ({ data: state.settings }), setAppSetting: state.setAppSetting })
}));
vi.mock('../src/components/reports/StockSummaryView', () => ({ StockSummaryView: () => <div>SUMMARY SCREEN</div> }));
vi.mock('../src/components/inventory/AdvancedInventoryView', () => ({
  AdvancedInventoryView: ({ forcedTab, embedded }: any) => <div>INVENTORY {forcedTab} {String(embedded)}</div>
}));

import { StockHubView, HUB_VIEW_RENDERERS } from '../src/components/hub/StockHubView';
import { STOCK_HUB_CONFIG } from '../src/components/hub/stockHubConfig';

const voucher = (id: string, type: string, no: string, extra: any = {}) => ({
  id, voucherType: type, voucherNumber: no, date: '2026-04-10', totalAmountPaise: 12345, narration: '', ...extra
});
const options = () => screen.getAllByRole('option');
const option = (name: string) => options().find((o) => o.textContent?.includes(name))!;

beforeEach(() => {
  cleanup();
  state.app.activeTab = { id: 'tab_stockHub', metadata: undefined };
  state.app.vouchers = [];
  state.app.openVoucherModal = vi.fn();
  state.flags = { inventory: { enabled: true } };
  state.settings = {};
  state.setAppSetting.mockClear();
  state.updateFeatureFlag.mockClear();
  state.insertEditLogEntry.mockClear();
});

describe('Stock Hub screen', () => {
  it('shows the sections that exist and hides Movement Analysis', async () => {
    render(<StockHubView />);
    expect(await screen.findByText('SUMMARY SCREEN')).toBeTruthy();
    expect(options()).toHaveLength(STOCK_HUB_CONFIG.entries.length - 1);
    expect(options().some((o) => o.textContent?.includes('Movement Analysis'))).toBe(false);
  });

  it('every entry of kind "view" has a real screen wired to it', () => {
    for (const e of STOCK_HUB_CONFIG.entries) {
      if (e.target.kind === 'view') expect(HUB_VIEW_RENDERERS[e.target.view]).toBeTypeOf('function');
    }
  });

  it('restores the remembered section', async () => {
    state.settings = { 'hub.lastSection.stockHub': 'batches' };
    render(<StockHubView />);
    expect(await screen.findByText(/INVENTORY batches true/)).toBeTruthy();
  });

  it('saves the chosen section in the app settings and never touches localStorage', async () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem');
    render(<StockHubView />);
    await screen.findByText('SUMMARY SCREEN');
    fireEvent.click(option('Price Lists'));
    expect(await screen.findByText(/INVENTORY priceLevels true/)).toBeTruthy();
    expect(state.setAppSetting).toHaveBeenCalledWith('hub.lastSection.stockHub', 'priceLists');
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('opens a deep-linked section', async () => {
    state.app.activeTab = { id: 'tab_stockHub', metadata: { section: 'bom' } };
    render(<StockHubView />);
    expect(await screen.findByText(/INVENTORY manufacturing true/)).toBeTruthy();
  });

  it('works from the keyboard: Down, Enter, Tab, Shift+Tab and Esc', async () => {
    render(<StockHubView />);
    await screen.findByText('SUMMARY SCREEN');
    const list = screen.getByRole('listbox');
    list.focus();
    fireEvent.keyDown(list, { key: 'ArrowDown' });
    fireEvent.keyDown(list, { key: 'Enter' });
    expect(await screen.findByText(/INVENTORY transfers true/)).toBeTruthy();
    const content = list.nextElementSibling as HTMLElement;
    await waitFor(() => expect(document.activeElement).toBe(content));
    fireEvent.keyDown(content, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(list);
    fireEvent.keyDown(list, { key: 'Tab' });
    expect(document.activeElement).toBe(content);
    act(() => { window.dispatchEvent(new Event('lekhapro_escape_unwind')); });
    expect(document.activeElement).toBe(list);
  });

  it('greys sections and offers "Turn on in Features" when Inventory is off, and turns it on with an audit entry', async () => {
    state.flags = { inventory: { enabled: false } };
    render(<StockHubView />);
    const btn = await screen.findByRole('button', { name: /Turn on in Features/i });
    expect(option('Stock Summary').getAttribute('aria-disabled')).toBe('true');
    expect(screen.queryByText('SUMMARY SCREEN')).toBeNull();
    fireEvent.click(btn);
    await waitFor(() => expect(state.updateFeatureFlag).toHaveBeenCalledWith('inventory', true, 'user'));
    await waitFor(() => expect(state.insertEditLogEntry).toHaveBeenCalled());
  });

  it('shows an error when the feature cannot be turned on', async () => {
    state.flags = { inventory: { enabled: false } };
    state.updateFeatureFlag.mockResolvedValueOnce(false);
    render(<StockHubView />);
    fireEvent.click(await screen.findByRole('button', { name: /Turn on in Features/i }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(state.insertEditLogEntry).not.toHaveBeenCalled();
  });
});

describe('Stock Hub voucher sections', () => {
  const open = async (label: string) => {
    render(<StockHubView />);
    await screen.findByText('SUMMARY SCREEN');
    fireEvent.click(option(label));
  };

  it('lists only vouchers of the right types, marks cancelled ones, opens on Enter', async () => {
    state.app.vouchers = [
      voucher('1', 'Stock Journal', 'SJ-1'),
      voucher('2', 'Stock Journal', 'SJ-2', { isCancelled: true }),
      voucher('3', 'Sales', 'S-1')
    ];
    await open('Stock Journal');
    expect(await screen.findByText('SJ-1')).toBeTruthy();
    expect(screen.getByText(/Cancelled/)).toBeTruthy();
    expect(screen.queryByText('S-1')).toBeNull();
    const row = screen.getByText('SJ-1').closest('tr') as HTMLElement;
    fireEvent.keyDown(row, { key: 'Enter' });
    expect(state.app.openVoucherModal).toHaveBeenCalledWith('Stock Journal', expect.objectContaining({ id: '1' }));
  });

  it('Rejections shows both In and Out and offers both New buttons', async () => {
    state.app.vouchers = [voucher('1', 'Rejections In', 'RI-1'), voucher('2', 'Rejections Out', 'RO-1')];
    await open('Rejections In and Out');
    expect(await screen.findByText('RI-1')).toBeTruthy();
    expect(screen.getByText('RO-1')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Rejections Out/ }));
    expect(state.app.openVoucherModal).toHaveBeenCalledWith('Rejections Out');
  });

  it('shows a clear empty state with a working New button', async () => {
    await open('Delivery Note');
    expect(await screen.findByText(/No vouchers of this type yet/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Delivery Note/ }));
    expect(state.app.openVoucherModal).toHaveBeenCalledWith('Delivery Note');
  });

  it('search filters rows and shows a no-match message', async () => {
    state.app.vouchers = [voucher('1', 'Receipt Note', 'RN-1')];
    await open('Receipt Note');
    fireEvent.change(await screen.findByLabelText('Search'), { target: { value: 'zzz' } });
    expect(screen.getByText(/No vouchers match/)).toBeTruthy();
  });

  it('caps a very long list at 1000 rows and says so', async () => {
    state.app.vouchers = Array.from({ length: 1200 }, (_, i) => voucher(String(i), 'Stock Journal', `SJ-${String(i).padStart(4, '0')}`));
    await open('Stock Journal');
    await screen.findByText(/Showing the newest 1000 of 1200/);
    expect(document.querySelectorAll('tr[data-row]').length).toBe(1000);
  });
});
