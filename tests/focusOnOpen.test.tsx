// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import { KeyboardList } from '../src/components/common/KeyboardList';
import { ReportHeadingBar } from '../src/components/reports/ReportHeadingBar';
import { MastersHeader } from '../src/components/masters/MastersHeader';

vi.mock('../src/i18n/LanguageContext', () => ({
  useTranslation: () => ({
    t: (k: string) => k,
    tr: (s: string) => s,
    tm: (s: string) => s
  })
}));

afterEach(() => {
  cleanup();
});

describe('Round 3 Task E: focus starts on list, not toolbar buttons', () => {
  it('focuses KeyboardList container on open when active', async () => {
    const { container } = render(
      <KeyboardList
        items={[{ id: '1', name: 'Row 1' }]}
        getKey={(r) => r.id}
        renderItem={(r) => <div key={r.id}>{r.name}</div>}
      />
    );
    const listEl = container.querySelector('[data-keyboard-list="true"]') as HTMLElement;
    expect(listEl).toBeTruthy();
    await waitFor(() => {
      expect(document.activeElement).toBe(listEl);
    });
  });

  it('does not steal focus if a text input is already focused', async () => {
    const { container } = render(
      <div>
        <input data-testid="search-box" />
        <KeyboardList
          items={[{ id: '1', name: 'Row 1' }]}
          getKey={(r) => r.id}
          renderItem={(r) => <div key={r.id}>{r.name}</div>}
        />
      </div>
    );
    const input = container.querySelector('[data-testid="search-box"]') as HTMLInputElement;
    input.focus();
    await new Promise((r) => setTimeout(r, 30));
    expect(document.activeElement).toBe(input);
  });

  it('keeps all buttons in ReportHeadingBar and MastersHeader out of Tab order', () => {
    const { container: c1 } = render(
      <ReportHeadingBar
        title="Day Book"
        periodLabel="FY 25-26"
        onBack={vi.fn()}
        onChangePeriod={vi.fn()}
        onSearchChange={vi.fn()}
        searchValue=""
        onToggleDetailed={vi.fn()}
        onOpenMultiFilter={vi.fn()}
        onOpenF12={vi.fn()}
        onExportCsv={vi.fn()}
        onPrint={vi.fn()}
      />
    );
    const badReportButtons = Array.from(c1.querySelectorAll('button')).filter((b) => b.tabIndex >= 0);
    expect(badReportButtons).toEqual([]);

    const { container: c2 } = render(
      <MastersHeader
        activeTab="ledgers"
        setActiveTab={vi.fn()}
        search=""
        setSearch={vi.fn()}
        ledgersCount={10}
        groupsCount={5}
        stockItemsCount={3}
        unitsCount={2}
        categoriesCount={1}
        godownsCount={1}
        onBack={vi.fn()}
        onNewLedger={vi.fn()}
        onNewStockGroup={vi.fn()}
        onNewStockItem={vi.fn()}
        onNewCategory={vi.fn()}
        onNewUnit={vi.fn()}
        onNewGodown={vi.fn()}
      />
    );
    const badMastersButtons = Array.from(c2.querySelectorAll('button')).filter((b) => b.tabIndex >= 0);
    expect(badMastersButtons).toEqual([]);
  });
});
