import { describe, it, expect } from 'vitest';
import { ACCOUNTS_HUB_CONFIG } from '../src/components/hub/accountsHubConfig';
import { TAX_HUB_CONFIG } from '../src/components/hub/taxHubConfig';
import { DATA_HUB_CONFIG } from '../src/components/hub/dataHubConfig';
import { resolveHubEntries } from '../src/components/hub/hubEngine';
import { makeOpenTabOnPick } from '../src/components/hub/openTabOnPick';
import { VIEW_SCOPE, isViewEnabled } from '../src/config/releaseScope';
import { SHORTCUT_DEFINITIONS, detectShortcutConflicts } from '../src/shortcuts/shortcutMap';
import { GATEWAY_HOTKEY_SPECS } from '../src/components/layout/gatewayHotkeySpecs';
import { buildGoToOptions } from '../src/components/modals/goToOptions';
import { PHRASE_DICTIONARIES } from '../src/i18n/phrases';
import { HI_PHASE3B_PHRASES } from '../src/i18n/phrases/hi_phase3b';
import { KN_PHASE3B_PHRASES } from '../src/i18n/phrases/kn_phase3b';
import { SCREEN_TITLES } from '../src/labels';

const HUBS = [ACCOUNTS_HUB_CONFIG, TAX_HUB_CONFIG, DATA_HUB_CONFIG];
const allOn = { isViewEnabled: () => true, isFeatureOn: () => true as boolean | undefined, hasPartners: true };

describe('Accounts, Tax and Compliance, and Data hub configs', () => {
  it('Accounts Hub has the agreed sections in order', () => {
    expect(ACCOUNTS_HUB_CONFIG.entries.map((e) => e.label)).toEqual([
      'Day Book', 'Ledger Vouchers', 'Trial Balance', 'Profit and Loss', 'Balance Sheet',
      'Fixed Assets Schedule', 'Reconciliation', 'Drafts (Proposed Entries)', 'Year-End CA Pack',
      // Placed here in Phase 3C so nothing became unreachable.
      'Parties and Items (Masters)', 'Ratio Analysis and Cash Flow', 'Cash Book', 'Bank Book', 'Receivables Ageing',
      'Payables Ageing', 'Cost Centre Summary', 'School / Trust DCB'
    ]);
  });
  it('Tax and Compliance Hub has the agreed sections and no E-Invoice or E-Way Bill entry yet (3E)', () => {
    const labels = TAX_HUB_CONFIG.entries.map((e) => e.label);
    expect(labels).toEqual([
      'GST Returns', 'Blocked ITC', 'Statutory Updates', 'TDS and Tax', 'Due Dates Calendar', 'Banking and BRS', 'Partners and Capital', "Partners' Capital Note"
    ]);
    expect(labels.join(' ')).not.toMatch(/E-Invoice|E-Way/i);
  });
  it('Data and Settings Hub has the agreed sections in order', () => {
    expect(DATA_HUB_CONFIG.entries.map((e) => e.label)).toEqual([
      'Backup and Restore', 'Import and Migration', 'AI Plugin Studio', 'Voice and Quick Entry (AI)', 'Edit Log', 'Year-End Closing', 'System Check', 'Settings'
    ]);
  });
  it.each(HUBS)('$id: ids are unique and the default section exists', (hub) => {
    const ids = hub.entries.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain(hub.defaultSection);
  });
  it.each(HUBS)('$id: every entry points at an enabled screen (no dead link) and the hub is enabled', (hub) => {
    expect(isViewEnabled(hub.view)).toBe(true);
    for (const e of hub.entries) {
      expect(VIEW_SCOPE.some((v) => v.view === e.releaseView), e.id).toBe(true);
      expect(isViewEnabled(e.releaseView as never), e.id).toBe(true);
      if (e.target.kind === 'openTab') expect(isViewEnabled(e.target.view), e.id).toBe(true);
      if (e.target.kind === 'view') expect(e.target.view, e.id).toBe(e.releaseView);
    }
  });
  it('every screen the old sidebar showed in these groups is a section of one of the hubs', () => {
    const reached = new Set(
      HUBS.flatMap((h) => h.entries.map((e) => (e.target.kind === 'openTab' || e.target.kind === 'view' ? e.target.view : 'daybook')))
    );
    for (const v of ['daybook', 'ledgerStatement', 'trialBalance', 'pnl', 'balanceSheet', 'fixedAssetsSchedule', 'reconciliationWorkbench',
      'proposedEntries', 'yearEndPack', 'gstHub', 'blockedItcRegister', 'statutoryUpdates', 'taxCenter', 'banking', 'partners', 'capitalNote',
      'backupRestore', 'xmlMigration', 'plugins', 'voiceAssistant', 'configure']) {
      expect(reached.has(v as never), v).toBe(true);
    }
  });
});

describe('hub entry rules', () => {
  it('partner entries show only when the company keeps partner records', () => {
    const on = resolveHubEntries(TAX_HUB_CONFIG.entries, allOn).map((r) => r.entry.id);
    const off = resolveHubEntries(TAX_HUB_CONFIG.entries, { ...allOn, hasPartners: false }).map((r) => r.entry.id);
    const unset = resolveHubEntries(TAX_HUB_CONFIG.entries, { isViewEnabled: () => true, isFeatureOn: () => true }).map((r) => r.entry.id);
    expect(on).toContain('partners');
    expect(on).toContain('capitalNote');
    expect(off).not.toContain('partners');
    expect(off).not.toContain('capitalNote');
    expect(unset).not.toContain('partners');
    expect(off).toHaveLength(6);
  });
  it('a switched-off GST locks GST Returns and Blocked ITC, and nothing else', () => {
    const locked = resolveHubEntries(TAX_HUB_CONFIG.entries, { ...allOn, isFeatureOn: (k) => k !== 'gst' })
      .filter((r) => r.state === 'locked').map((r) => r.entry.id);
    expect(locked).toEqual(['gstReturns', 'blockedItc']);
  });
  it('a screen switched off in the release scope is hidden', () => {
    const r = resolveHubEntries(DATA_HUB_CONFIG.entries, { ...allOn, isViewEnabled: (v) => v !== 'plugins' });
    expect(r.some((x) => x.entry.id === 'plugins')).toBe(false);
    expect(r).toHaveLength(7);
  });
  it('picking an "own tab" entry opens that tab; other entries do nothing', () => {
    const calls: unknown[][] = [];
    const pick = makeOpenTabOnPick((...a: unknown[]) => { calls.push(a); });
    const find = (hub: typeof TAX_HUB_CONFIG, id: string) => ({ entry: hub.entries.find((e) => e.id === id)!, state: 'ready' as const });
    pick(find(ACCOUNTS_HUB_CONFIG, 'trialBalance'));
    pick(find(ACCOUNTS_HUB_CONFIG, 'dayBook'));
    pick(find(DATA_HUB_CONFIG, 'backup'));
    expect(calls).toEqual([['trialBalance', 'Trial Balance']]);
  });
});

describe('entry points', () => {
  it('Gateway keys F, N and Y open the three hubs and clash with nothing', () => {
    const t = (id: string) => GATEWAY_HOTKEY_SPECS.find((s) => s.id === id)?.target;
    expect(t('gw_f')).toEqual({ kind: 'view', view: 'accountsHub' });
    expect(t('gw_n')).toEqual({ kind: 'view', view: 'taxHub' });
    expect(t('gw_y')).toEqual({ kind: 'view', view: 'dataHub' });
    const keys = GATEWAY_HOTKEY_SPECS.map((s) => s.keyChar.toUpperCase());
    expect(new Set(keys).size).toBe(keys.length);
    expect(detectShortcutConflicts(SHORTCUT_DEFINITIONS)).toEqual([]);
  });
  it('Go To lists the three hubs and opens them as tabs', () => {
    const calls: unknown[][] = [];
    const { allOptions } = buildGoToOptions({
      setActiveView: () => {}, openTab: (...a: unknown[]) => { calls.push(a); },
      openVoucherModal: () => {}, closeModal: () => {}, ledgers: [], stockItems: []
    } as never);
    const all = allOptions as { id: string; action: () => void }[];
    for (const id of ['rep_accounts_hub', 'rep_tax_hub', 'rep_data_hub']) all.find((o) => o.id === id)!.action();
    expect(calls).toEqual([
      ['accountsHub', 'Accounts Hub', undefined],
      ['taxHub', 'Tax and Compliance Hub', undefined],
      ['dataHub', 'Data and Settings Hub', undefined]
    ]);
  });
  it('the three hubs have a title label', () => {
    expect(SCREEN_TITLES.accountsHub).toBe('Accounts Hub');
    expect(SCREEN_TITLES.taxHub).toBe('Tax and Compliance Hub');
    expect(SCREEN_TITLES.dataHub).toBe('Data and Settings Hub');
  });
});

describe('translations', () => {
  it('Hindi and Kannada cover the same Phase 3B labels, are wired in, and do not override older wording', () => {
    const keys = Object.keys(HI_PHASE3B_PHRASES);
    expect(Object.keys(KN_PHASE3B_PHRASES).sort()).toEqual([...keys].sort());
    for (const k of keys) {
      expect(PHRASE_DICTIONARIES.hi?.[k]).toBe(HI_PHASE3B_PHRASES[k]);
      expect(PHRASE_DICTIONARIES.kn?.[k]).toBe(KN_PHASE3B_PHRASES[k]);
    }
  });
  it.each(HUBS)('$id: every section label and the hub title have Hindi and Kannada text', (hub) => {
    for (const label of [hub.title, ...hub.entries.map((e) => e.label)]) {
      expect(PHRASE_DICTIONARIES.hi?.[label], `hi: ${label}`).toBeTruthy();
      expect(PHRASE_DICTIONARIES.kn?.[label], `kn: ${label}`).toBeTruthy();
    }
  });
});
