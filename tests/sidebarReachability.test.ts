import { describe, it, expect } from 'vitest';
import { buildSidebarNavGroups } from '../src/components/layout/sidebarNavItems';
import { ALL_HUBS, hubScreens, owningHubView, targetView } from '../src/components/hub/hubReach';
import { resolveHubEntries } from '../src/components/hub/hubEngine';
import { makeOpenTabOnPick } from '../src/components/hub/openTabOnPick';
import { isViewEnabled } from '../src/config/releaseScope';
import { PHRASE_DICTIONARIES } from '../src/i18n/phrases';
import type { AppView } from '../src/types';

/**
 * Frozen list: every enabled screen the OLD sidebar, Gateway menu and Go To could open (38 screens).
 * It was produced by running the old builders and clicking every entry (see docs/REACHABILITY.md, BEFORE).
 */
const BEFORE: AppView[] = [
  'accountsHub', 'backupRestore', 'balanceSheet', 'banking', 'billsOutstanding', 'capitalNote', 'compliance',
  'configure', 'dashboard', 'dataHub', 'daybook', 'editLog', 'fixedAssetsSchedule', 'gstHub', 'institution',
  'inventoryHub', 'ledgerStatement', 'masters', 'partners', 'plugins', 'pnl', 'purchaseHub', 'ratioAndCashFlow',
  'reconciliationWorkbench', 'salesHub', 'scanBill', 'stockHub', 'stockSummary', 'systemCheck', 'taxCenter',
  'taxHub', 'trialBalance', 'universalReport', 'voiceAssistant', 'vouchers', 'xmlMigration', 'yearEndClosing',
  'yearEndPack'
];

function buildSidebar(opts: { inventory?: boolean; active?: AppView } = {}) {
  const opened: { view: AppView; title?: string }[] = [];
  const groups = buildSidebarNavGroups({
    activeView: opts.active ?? 'dashboard',
    isInventoryEnabled: opts.inventory ?? true,
    isGstEnabled: true,
    showPartnerEntries: true,
    setActiveView: (view) => { opened.push({ view }); },
    openTab: (view, title) => { opened.push({ view, title }); },
    openVoucherModal: () => { opened.push({ view: 'vouchers' }); }
  });
  return { groups, opened };
}

const everythingOn = { isViewEnabled: (v: string) => isViewEnabled(v as AppView), isFeatureOn: () => true, hasPartners: true };

describe('new sidebar', () => {
  it('has Home and the six hubs, in order', () => {
    const items = buildSidebar().groups.flatMap((g) => g.items.map((i) => i.id));
    expect(items).toEqual(['home', 'salesHub', 'purchaseHub', 'stockHub', 'accountsHub', 'taxHub', 'dataHub']);
  });
  it('each entry opens its own screen on one click', () => {
    const { groups, opened } = buildSidebar();
    for (const item of groups.flatMap((g) => g.items)) {
      opened.length = 0;
      item.onClick();
      expect(opened.map((o) => o.view), item.id).toEqual([item.view]);
    }
  });
  it('hides the Stock Hub when stock is switched off, and nothing else', () => {
    const items = buildSidebar({ inventory: false }).groups.flatMap((g) => g.items.map((i) => i.id));
    expect(items).not.toContain('stockHub');
    expect(items).toHaveLength(6);
  });
  it('lights the owning hub for a screen opened from it, and none for shared screens', () => {
    const active = (v: AppView) => buildSidebar({ active: v }).groups.flatMap((g) => g.items).filter((i) => i.isActive).map((i) => i.id);
    expect(active('trialBalance')).toEqual(['accountsHub']);
    expect(active('taxCenter')).toEqual(['taxHub']);
    expect(active('inventoryHub')).toEqual(['stockHub']);
    expect(active('accountsHub')).toEqual(['accountsHub']);
    expect(active('dashboard')).toEqual(['home']);
    expect(active('vouchers')).toEqual([]);
    expect(owningHubView('daybook')).toBeUndefined();
  });
});

describe('reachability: nothing became unreachable', () => {
  const sidebarViews = new Set(buildSidebar().groups.flatMap((g) => g.items.map((i) => i.view)));
  const sectionViews = new Set<AppView>();
  for (const hub of ALL_HUBS) {
    for (const r of resolveHubEntries(hub.entries, everythingOn)) sectionViews.add(targetView(r.entry.target));
  }

  /** 1 = a sidebar entry, 2 = a sidebar hub entry then one section, 0 = not reachable. */
  const steps = (v: AppView): number => (sidebarViews.has(v) ? 1 : sectionViews.has(v) ? 2 : 0);

  it('every one of the 38 old screens is reachable in two steps or fewer', () => {
    const lost = BEFORE.filter((v) => steps(v) === 0);
    const counts = { before: BEFORE.length, oneStep: BEFORE.filter((v) => steps(v) === 1).length, twoSteps: BEFORE.filter((v) => steps(v) === 2).length, notReachable: lost.length };
    console.log('REACHABILITY COUNTS', JSON.stringify(counts));
    expect(lost).toEqual([]);
    expect(counts.oneStep + counts.twoSteps).toBe(BEFORE.length);
  });
  it('every screen in the frozen list is still enabled in the release scope', () => {
    expect(BEFORE.filter((v) => !isViewEnabled(v))).toEqual([]);
  });
  it('every hub section opens an enabled screen', () => {
    for (const hub of ALL_HUBS) for (const v of hubScreens(hub)) expect(isViewEnabled(v), `${hub.id}:${v}`).toBe(true);
  });
  it('the Report viewer sections each open a different report', () => {
    const entries = ALL_HUBS.flatMap((h) => h.entries).filter((e) => e.target.kind === 'openTab' && e.target.view === 'universalReport');
    const ids = entries.map((e) => (e.target.kind === 'openTab' ? String(e.target.metadata?.reportId) : ''));
    expect(ids.sort()).toEqual(['bank_book', 'cash_book', 'cost_centre_summary', 'payables_ageing', 'receivables_ageing']);
    const calls: unknown[][] = [];
    const pick = makeOpenTabOnPick((...a: unknown[]) => { calls.push(a); });
    pick({ entry: entries[0], state: 'ready' });
    expect(calls[0][2]).toEqual(entries[0].target.kind === 'openTab' ? entries[0].target.metadata : undefined);
  });
  it('sections that need a switched-off feature stay listed (locked), so they can be turned on', () => {
    const all = resolveHubEntries(ALL_HUBS.flatMap((h) => h.entries), { ...everythingOn, isFeatureOn: () => false });
    expect(all.some((r) => r.entry.id === 'institution' && r.state === 'locked')).toBe(true);
  });
});

describe('translations for the new sidebar and the screens placed into hubs', () => {
  const labels = ['Work areas', 'Data and Settings', 'Sales Hub', 'Purchase Hub', 'Accounts Hub', 'Tax and Compliance Hub',
    ...ALL_HUBS.flatMap((h) => h.entries.map((e) => e.label))];
  it.each(['hi', 'kn'] as const)('%s has text for every hub name and section label', (lang) => {
    const missing = labels.filter((l) => !PHRASE_DICTIONARIES[lang]?.[l]);
    expect(missing).toEqual([]);
  });
});
