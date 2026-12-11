// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

const state = vi.hoisted(() => ({
  app: { activeTab: { id: 'tab_hub', metadata: undefined as any }, openTab: vi.fn(), activeCompany: { entityType: 'PRIVATE_LIMITED' } as any },
  registry: undefined as any,
  flags: { gst: { enabled: true } } as Record<string, { enabled: boolean }>,
  settings: {} as Record<string, string>,
  setAppSetting: vi.fn(async () => ({ success: true })),
  updateFeatureFlag: vi.fn(async () => true),
  insertEditLogEntry: vi.fn(async () => undefined)
}));

vi.mock('../src/context/AppContext', () => ({ useApp: () => state.app }));
vi.mock('../src/components/modals/wizardSteps/useEntityRegistry', () => ({ useEntityRegistry: () => ({ registry: state.registry }) }));
vi.mock('../src/services/featureService', () => ({
  fetchFeatureFlags: async () => state.flags,
  fetchFeatureDefinitions: async () => [{ key: 'gst', label: 'GST' }],
  updateFeatureFlag: state.updateFeatureFlag
}));
vi.mock('../src/services/editLogService', () => ({ insertEditLogEntry: state.insertEditLogEntry }));
vi.mock('../src/services/notificationStore', () => ({ pushToast: vi.fn() }));
vi.mock('../src/services/dbBridge', () => ({
  getDbBridge: () => ({ getAppSettings: async () => ({ data: state.settings }), setAppSetting: state.setAppSetting })
}));
vi.mock('../src/components/reports/DayBookView', () => ({
  DayBookView: ({ initialVoucherType, embedded }: any) => <div>DAYBOOK {String(initialVoucherType)} {String(embedded)}</div>
}));
vi.mock('../src/components/partners/PartnersView', () => ({ PartnersView: () => <div>PARTNERS SCREEN</div> }));
vi.mock('../src/components/reports/PartnersCapitalNote', () => ({ PartnersCapitalNote: () => <div>CAPITAL NOTE SCREEN</div> }));
vi.mock('../src/components/statutory/StatutoryUpdatesContainer', () => ({ StatutoryUpdatesContainer: () => <div>STATUTORY SCREEN</div> }));
vi.mock('../src/components/gst/BlockedItcRegisterContainer', () => ({ BlockedItcRegisterContainer: () => <div>BLOCKED ITC SCREEN</div> }));
vi.mock('../src/components/utilities/BackupRestoreView', () => ({ BackupRestoreView: () => <div>BACKUP SCREEN</div> }));
vi.mock('../src/components/utilities/TallyMigrationView', () => ({ TallyMigrationView: () => <div>IMPORT SCREEN</div> }));
vi.mock('../src/components/voice/VoiceAssistantView', () => ({ VoiceAssistantView: () => <div>VOICE SCREEN</div> }));

import { AccountsHubView } from '../src/components/hub/AccountsHubView';
import { TaxHubView } from '../src/components/hub/TaxHubView';
import { DataHubView } from '../src/components/hub/DataHubView';
import { EMBEDDED_HUB_VIEWS } from '../src/components/hub/adminHubRenderer';
import { ACCOUNTS_HUB_CONFIG } from '../src/components/hub/accountsHubConfig';
import { TAX_HUB_CONFIG } from '../src/components/hub/taxHubConfig';
import { DATA_HUB_CONFIG } from '../src/components/hub/dataHubConfig';

const options = () => screen.getAllByRole('option');
const option = (name: string) => options().find((o) => o.textContent?.includes(name))!;

beforeEach(() => {
  cleanup();
  state.app.activeTab = { id: 'tab_hub', metadata: undefined };
  state.app.openTab = vi.fn();
  state.app.activeCompany = { entityType: 'PRIVATE_LIMITED' };
  state.registry = undefined;
  state.flags = { gst: { enabled: true } };
  state.settings = {};
  state.setAppSetting.mockClear();
  state.updateFeatureFlag.mockClear();
});

describe('Accounts Hub screen', () => {
  it('shows seventeen sections, opens on the Day Book inside the hub, and opens no tab on load', async () => {
    render(<AccountsHubView />);
    expect(await screen.findByText('DAYBOOK undefined true')).toBeTruthy();
    expect(options()).toHaveLength(17);
    expect(state.app.openTab).not.toHaveBeenCalled();
  });

  it('choosing Trial Balance opens it as its own tab, and the button opens it again', async () => {
    render(<AccountsHubView />);
    await screen.findAllByRole('option');
    fireEvent.click(option('Trial Balance'));
    expect(state.app.openTab).toHaveBeenCalledWith('trialBalance', 'Trial Balance');
    fireEvent.click(await screen.findByRole('button', { name: /Open/ }));
    expect(state.app.openTab).toHaveBeenCalledTimes(2);
  });

  it('Reconciliation and Drafts open their own tabs', async () => {
    render(<AccountsHubView />);
    await screen.findAllByRole('option');
    fireEvent.click(option('Reconciliation'));
    fireEvent.click(option('Drafts'));
    expect(state.app.openTab).toHaveBeenNthCalledWith(1, 'reconciliationWorkbench', 'Reconciliation Workbench');
    expect(state.app.openTab).toHaveBeenNthCalledWith(2, 'proposedEntries', 'Proposed Entries');
  });

  it('a remembered own-tab section shows its button but does not open a tab by itself', async () => {
    state.settings = { 'hub.lastSection.accountsHub': 'pnl' };
    render(<AccountsHubView />);
    expect(await screen.findByRole('button', { name: /Open/ })).toBeTruthy();
    expect(state.app.openTab).not.toHaveBeenCalled();
  });

  it('saves the chosen section in app settings, not localStorage', async () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem');
    render(<AccountsHubView />);
    await screen.findAllByRole('option');
    fireEvent.click(option('Balance Sheet'));
    expect(state.setAppSetting).toHaveBeenCalledWith('hub.lastSection.accountsHub', 'balanceSheet');
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('opens a deep-linked section', async () => {
    state.app.activeTab = { id: 'tab_hub', metadata: { section: 'pnl' } };
    render(<AccountsHubView />);
    expect(await screen.findByRole('button', { name: /Open/ })).toBeTruthy();
  });
});

describe('Tax and Compliance Hub screen', () => {
  it('hides the two partner entries for a company and shows them for a partnership', async () => {
    render(<TaxHubView />);
    await screen.findAllByRole('option');
    expect(options()).toHaveLength(6);
    cleanup();
    state.app.activeCompany = { entityType: 'PARTNERSHIP' };
    render(<TaxHubView />);
    await screen.findAllByRole('option');
    expect(options()).toHaveLength(8);
    fireEvent.click(option('Partners and Capital'));
    expect(await screen.findByText('PARTNERS SCREEN')).toBeTruthy();
    fireEvent.click(option("Partners' Capital Note"));
    expect(await screen.findByText('CAPITAL NOTE SCREEN')).toBeTruthy();
  });

  it('follows the entity registry when it knows the entity type', async () => {
    state.app.activeCompany = { entityType: 'TRUST' };
    state.registry = { TRUST: { partnerRecords: true } };
    render(<TaxHubView />);
    await screen.findAllByRole('option');
    expect(options()).toHaveLength(8);
  });

  it('embeds Statutory Updates and Blocked ITC, and opens GST Returns, TDS and Banking as tabs', async () => {
    render(<TaxHubView />);
    await screen.findAllByRole('option');
    fireEvent.click(option('Statutory Updates'));
    expect(await screen.findByText('STATUTORY SCREEN')).toBeTruthy();
    fireEvent.click(option('Blocked ITC'));
    expect(await screen.findByText('BLOCKED ITC SCREEN')).toBeTruthy();
    fireEvent.click(option('TDS and Tax'));
    fireEvent.click(option('Banking and BRS'));
    fireEvent.click(option('GST Returns'));
    expect(state.app.openTab.mock.calls).toEqual([['taxCenter', 'TDS & Tax Center'], ['banking', 'Banking & BRS'], ['gstHub', 'GST Returns']]);
  });

  it('with GST switched off, GST Returns is locked and picking it opens no tab', async () => {
    state.flags = { gst: { enabled: false } };
    render(<TaxHubView />);
    await screen.findAllByRole('option');
    fireEvent.click(option('GST Returns'));
    expect(await screen.findByText('Turn on in Features')).toBeTruthy();
    expect(state.app.openTab).not.toHaveBeenCalled();
  });
});

describe('Data and Settings Hub screen', () => {
  it('shows eight sections and opens on Backup and Restore inside the hub', async () => {
    render(<DataHubView />);
    expect(await screen.findByText('BACKUP SCREEN')).toBeTruthy();
    expect(options()).toHaveLength(8);
    fireEvent.click(option('Import and Migration'));
    expect(await screen.findByText('IMPORT SCREEN')).toBeTruthy();
    fireEvent.click(option('Voice and Quick Entry'));
    expect(await screen.findByText('VOICE SCREEN')).toBeTruthy();
    expect(state.app.openTab).not.toHaveBeenCalled();
  });

  it('AI Plugin Studio and Settings open their own tabs', async () => {
    render(<DataHubView />);
    await screen.findAllByRole('option');
    fireEvent.click(option('AI Plugin Studio'));
    fireEvent.click(option('Settings'));
    expect(state.app.openTab.mock.calls).toEqual([['plugins', 'AI Plugin Studio'], ['configure', 'Settings']]);
  });
});

describe('hub wiring', () => {
  it('every "view" target is embedded and every embedded screen is used by a hub (no dead link, no unused screen)', () => {
    const viewTargets = [ACCOUNTS_HUB_CONFIG, TAX_HUB_CONFIG, DATA_HUB_CONFIG]
      .flatMap((h) => h.entries).flatMap((e) => (e.target.kind === 'view' ? [e.target.view] : []));
    for (const v of viewTargets) expect(EMBEDDED_HUB_VIEWS[v], v).toBeTypeOf('function');
    expect(Object.keys(EMBEDDED_HUB_VIEWS).sort()).toEqual([...new Set(viewTargets)].sort());
  });
});
