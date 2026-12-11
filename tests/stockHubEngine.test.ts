import { describe, it, expect } from 'vitest';
import { resolveHubEntries, moveSelection, pickSection, sectionFromMetadata } from '../src/components/hub/hubEngine';
import { STOCK_HUB_CONFIG } from '../src/components/hub/stockHubConfig';
import { VIEW_SCOPE, isViewEnabled } from '../src/config/releaseScope';
import { SHORTCUT_DEFINITIONS, detectShortcutConflicts } from '../src/shortcuts/shortcutMap';
import type { HubEntry } from '../src/components/hub/hubTypes';

const icon = (() => null) as unknown as HubEntry['icon'];
const mk = (id: string, releaseView: string, featureKey?: string): HubEntry => ({
  id, label: id, icon, releaseView, featureKey, target: { kind: 'view', view: 'stockSummary' }
});
const allOn = { isViewEnabled: () => true, isFeatureOn: () => true as boolean | undefined };

describe('hub engine: which entries show', () => {
  it('hides an entry whose screen is not enabled (no dead link)', () => {
    const r = resolveHubEntries([mk('a', 'x'), mk('b', 'y')], { ...allOn, isViewEnabled: (v) => v === 'y' });
    expect(r.map((e) => e.entry.id)).toEqual(['b']);
  });
  it('keeps an entry visible but locked when its feature is off', () => {
    const r = resolveHubEntries([mk('a', 'x', 'inventory')], { ...allOn, isFeatureOn: () => false });
    expect(r).toHaveLength(1);
    expect(r[0].state).toBe('locked');
  });
  it('treats an entry as ready while the feature switches are still loading', () => {
    const r = resolveHubEntries([mk('a', 'x', 'inventory')], { ...allOn, isFeatureOn: () => undefined });
    expect(r[0].state).toBe('ready');
  });
  it('an entry with no feature switch is never locked', () => {
    expect(resolveHubEntries([mk('a', 'x')], { ...allOn, isFeatureOn: () => false })[0].state).toBe('ready');
  });
  it('empty entry list gives an empty result', () => {
    expect(resolveHubEntries([], allOn)).toEqual([]);
  });
});

describe('hub engine: keyboard and section choice', () => {
  it('moveSelection stops at both ends and survives an empty list', () => {
    expect(moveSelection(0, 3, -1)).toBe(0);
    expect(moveSelection(2, 3, 1)).toBe(2);
    expect(moveSelection(1, 3, 1)).toBe(2);
    expect(moveSelection(0, 0, 1)).toBe(0);
  });
  const vis = resolveHubEntries([mk('a', 'x'), mk('b', 'x'), mk('c', 'x')], allOn);
  it('deep link beats remembered beats default beats first', () => {
    expect(pickSection(vis, 'c', 'b', 'a')).toBe('c');
    expect(pickSection(vis, undefined, 'b', 'a')).toBe('b');
    expect(pickSection(vis, undefined, null, 'a')).toBe('a');
    expect(pickSection(vis, undefined, null, 'zzz')).toBe('a');
  });
  it('skips ids that are not visible and returns undefined for an empty hub', () => {
    expect(pickSection(vis, 'gone', 'gone2', 'b')).toBe('b');
    expect(pickSection([], 'a', 'a', 'a')).toBeUndefined();
  });
  it('reads the section from tab metadata only when it is a non-empty string', () => {
    expect(sectionFromMetadata({ section: 'bom' })).toBe('bom');
    expect(sectionFromMetadata({ section: 5 })).toBeUndefined();
    expect(sectionFromMetadata({ section: '' })).toBeUndefined();
    expect(sectionFromMetadata(undefined)).toBeUndefined();
  });
});

describe('Stock Hub configuration', () => {
  it('has unique ids and the default section exists', () => {
    const ids = STOCK_HUB_CONFIG.entries.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain(STOCK_HUB_CONFIG.defaultSection);
  });
  it('lists every section the brief asks for', () => {
    const labels = STOCK_HUB_CONFIG.entries.map((e) => e.label);
    for (const l of ['Stock Summary', 'Godowns', 'Batches', 'Bill of Materials', 'Stock Journal', 'Physical Stock', 'Delivery Note', 'Receipt Note', 'Rejections In and Out', 'Price Lists', 'Reorder Levels', 'Movement Analysis']) {
      expect(labels).toContain(l);
    }
  });
  it('the Stock Hub screen is enabled in the release scope', () => {
    expect(isViewEnabled('stockHub')).toBe(true);
  });
  it('every entry points at an enabled screen, except the Movement Analysis slot which stays hidden', () => {
    const scoped = new Set(VIEW_SCOPE.filter((v) => v.enabled).map((v) => String(v.view)));
    const hidden = STOCK_HUB_CONFIG.entries.filter((e) => !scoped.has(e.releaseView)).map((e) => e.id);
    expect(hidden).toEqual(['movementAnalysis']);
  });
  it('with the real release scope, Movement Analysis does not appear', () => {
    const r = resolveHubEntries(STOCK_HUB_CONFIG.entries, { isViewEnabled: (v) => isViewEnabled(v as never), isFeatureOn: () => true });
    expect(r.map((e) => e.entry.id)).not.toContain('movementAnalysis');
    expect(r).toHaveLength(STOCK_HUB_CONFIG.entries.length - 1);
  });
  it('hub keys are registered and clash with nothing', () => {
    expect(SHORTCUT_DEFINITIONS.some((s) => s.id === 'hub_focus_list')).toBe(true);
    expect(SHORTCUT_DEFINITIONS.some((s) => s.id === 'hub_focus_content')).toBe(true);
    expect(detectShortcutConflicts(SHORTCUT_DEFINITIONS)).toEqual([]);
  });
});
