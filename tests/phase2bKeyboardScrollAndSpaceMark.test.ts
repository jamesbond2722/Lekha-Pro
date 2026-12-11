import { describe, it, expect } from 'vitest';
import { computeMarkedSummary } from '../src/hooks/useRowMarking';
import { resolveSyncedRowIndex } from '../src/hooks/useScrollSelectorSync';
import { resolveNextHomeCandidate, type FocusCandidate } from '../src/shortcuts/focusZoneRegistry';
import type { MarkColorSlot } from '../src/components/ui/DataTable';

describe('Phase 2B: Keyboard Focus Zones, Zero-Lag Scroll Sync & Space-to-Mark', () => {
  it('computes exact integer-paise Debit, Credit, and Net totals across marked rows (K1)', () => {
    const sampleRows = [
      { id: 'v1', dr: 150000, cr: 0 },
      { id: 'v2', dr: 0, cr: 45000 },
      { id: 'v3', dr: 25000, cr: 0 },
    ];
    const marks = new Map<string, MarkColorSlot>([
      ['v1', 1],
      ['v2', 2],
    ]);

    const summary = computeMarkedSummary(sampleRows, marks, {
      getKey: (r) => r.id,
      getDebitPaise: (r) => r.dr,
      getCreditPaise: (r) => r.cr,
    });

    expect(summary.count).toBe(2);
    expect(summary.debitPaise).toBe(150000);
    expect(summary.creditPaise).toBe(45000);
    expect(summary.netDiffPaise).toBe(105000);
    expect(summary.netSide).toBe('Dr');
  });

  it('keeps row selection inside the visible window synchronously on a 3,000-row scroll (K2)', () => {
    const visibleWindow = Array.from({ length: 25 }, (_, i) => 1420 + i);
    const synced = resolveSyncedRowIndex({
      visibleIndices: visibleWindow,
      currentIndex: 10,
      anchorRatio: 0.25,
    });

    expect(synced).toBe(1426);

    const unchanged = resolveSyncedRowIndex({
      visibleIndices: visibleWindow,
      currentIndex: 1430,
      anchorRatio: 0.25,
    });
    expect(unchanged).toBe(1430);
  });

  it('routes arrow keys across Sidebar, Period Bar, Quick Actions, Summary Cards & Lists (K3)', () => {
    const makeEl = () => ({ focus: () => {}, contains: () => false }) as unknown as HTMLElement;
    const sidebar0 = makeEl();
    const period0 = makeEl();
    const action0 = makeEl();
    const card0 = makeEl();
    const list0 = makeEl();

    const candidates: FocusCandidate[] = [
      { element: sidebar0, zoneId: 'sidebar', indexInZone: 0 },
      { element: period0, zoneId: 'period-bar', indexInZone: 0 },
      { element: action0, zoneId: 'quick-actions', indexInZone: 0 },
      { element: card0, zoneId: 'summary-cards', indexInZone: 0 },
      { element: list0, zoneId: 'activity-lists', indexInZone: 0 },
    ];

    const first = resolveNextHomeCandidate(candidates, null, 'ArrowDown');
    expect(first?.zoneId).toBe('period-bar');

    expect(resolveNextHomeCandidate(candidates, period0, 'ArrowDown')?.zoneId).toBe('quick-actions');
    expect(resolveNextHomeCandidate(candidates, action0, 'ArrowDown')?.zoneId).toBe('summary-cards');
    expect(resolveNextHomeCandidate(candidates, card0, 'ArrowDown')?.zoneId).toBe('activity-lists');

    expect(resolveNextHomeCandidate(candidates, action0, 'ArrowLeft')?.zoneId).toBe('sidebar');
    expect(resolveNextHomeCandidate(candidates, sidebar0, 'ArrowRight')?.zoneId).not.toBe('sidebar');
  });
});
