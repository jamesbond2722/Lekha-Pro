// @vitest-environment jsdom
import React from 'react';
import Database from 'better-sqlite3';
import * as path from 'path';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { translateMasterName } from '../src/i18n/masterTranslator';
import { transliterateWordToScript } from '../src/i18n/phoneticTransliterator';
import { ledgerMatches, searchLedgers } from '../src/shared/ledgerSearch';
import { LanguageProvider, useLanguage } from '../src/i18n/LanguageContext';
import { TrialBalanceTable } from '../src/components/reports/TrialBalanceTable';
import { LedgerPicker } from '../src/components/common/LedgerPicker';
import { LanguageFontPanel } from '../src/components/modals/LanguageFontPanel';
import { filterTrialBalanceItems, EMPTY_REPORT_CRITERIA } from '../src/shared/reportFilterUtils';
import { runMigrations } from '../electron/db/migrationRunner';
import { insertGroupQuery } from '../electron/db/queries/groupQueries';
import { insertLedgerQuery } from '../electron/db/queries/ledgerQueries';
import { insertStockItemQuery } from '../electron/db/queries/stockQueries';

const SAMPLE_ITEMS = [
  {
    ledgerId: 'l1',
    ledgerName: 'Cash',
    groupName: 'Cash-in-Hand',
    openingPaise: 0,
    openingType: 'Dr' as const,
    debitPaise: 50000,
    creditPaise: 0,
    closingDrPaise: 50000,
    closingCrPaise: 0
  },
  {
    ledgerId: 'l2',
    ledgerName: 'Kaveri Agencies',
    groupName: 'Sundry Debtors',
    openingPaise: 0,
    openingType: 'Dr' as const,
    debitPaise: 0,
    creditPaise: 50000,
    closingDrPaise: 0,
    closingCrPaise: 50000
  }
];

const MultiMasterHarness: React.FC = () => {
  const { setLanguagePrefs, tm } = useLanguage();
  return (
    <div>
      <button type="button" onClick={() => void setLanguagePrefs({ language: 'kn', masterLanguageMode: 'match_ui' })}>
        KN Match UI
      </button>
      <button type="button" onClick={() => void setLanguagePrefs({ language: 'kn', masterLanguageMode: 'english' })}>
        KN Ledgers English
      </button>
      <button type="button" onClick={() => void setLanguagePrefs({ language: 'kn', masterLanguageMode: 'bilingual' })}>
        KN Bilingual
      </button>
      <button type="button" onClick={() => void setLanguagePrefs({ language: 'hi', masterLanguageMode: 'match_ui' })}>
        HI Match UI
      </button>
      <div data-testid="tm-probe">{tm('Profit & Loss A/c')}</div>
      <LanguageFontPanel />
      <LedgerPicker
        voucherType="Payment"
        field="line"
        ledgers={[
          { id: 'l1', companyId: 'c1', name: 'Cash', groupId: 'g1', groupName: 'Cash-in-Hand', openingBalancePaise: 0, openingBalanceType: 'Dr' },
          { id: 'l2', companyId: 'c1', name: 'Kaveri Agencies', groupId: 'g2', groupName: 'Sundry Debtors', openingBalancePaise: 0, openingBalanceType: 'Dr' }
        ]}
        groups={[
          { id: 'g1', name: 'Cash-in-Hand' },
          { id: 'g2', name: 'Sundry Debtors' }
        ]}
        value=""
        onChange={vi.fn()}
      />
      <TrialBalanceTable
        items={SAMPLE_ITEMS}
        cfg={{
          viewMode: 'ledger',
          isDetailed: true,
          showOpening: false,
          showTransactions: true,
          nettTransactionsOnly: false,
          showClosing: true,
          showZeroBalances: false,
          sortBy: 'name',
          scale: 'actual'
        }}
        expandedGroups={new Set(['Cash-in-Hand', 'Sundry Debtors'])}
        onToggleGroup={vi.fn()}
        onDrillLedger={vi.fn()}
        onBack={vi.fn()}
        totals={{
          totalOpeningDrPaise: 0,
          totalOpeningCrPaise: 0,
          totalDebitPaise: 50000,
          totalCreditPaise: 50000,
          totalClosingDrPaise: 50000,
          totalClosingCrPaise: 50000
        }}
      />
    </div>
  );
};

describe('Multi-Purpose Master Language Switch & Full Ledger Translation', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('translates curated groups/ledgers and offline-transliterates custom names cleanly', () => {
    expect(translateMasterName('Cash', 'kn', 'match_ui')).toBe('ನಗದು');
    expect(translateMasterName('Cash', 'hi', 'match_ui')).toBe('नकद');
    expect(translateMasterName('4200. Land', 'kn', 'match_ui')).toBe('4200. ಭೂಮಿ / ಜಮೀನು');
    expect(translateMasterName('Kaveri Agencies', 'kn', 'match_ui')).toContain('ಕಾವೇರಿ');
    expect(translateMasterName('Cash', 'kn', 'english')).toBe('Cash');
    expect(translateMasterName('Cash', 'kn', 'bilingual')).toBe('ನಗದು · Cash');
    expect(translateMasterName('Custom Party', 'kn', 'match_ui', 'ಕಸ್ಟಮ್ ಪಾರ್ಟಿ')).toBe('ಕಸ್ಟಮ್ ಪಾರ್ಟಿ');
    expect(transliterateWordToScript('Shankar', 'hi')).toContain('श');
  });

  it('supports bilingual Unicode search across Kannada, Hindi and English queries', () => {
    const ledgers = [
      { id: '1', name: 'Cash', localName: 'ನಗದು', groupName: 'Cash-in-Hand' },
      { id: '2', name: 'Ramesh Traders', localName: 'ರಮೇಶ್ ಟ್ರೇಡರ್ಸ್', groupName: 'Sundry Debtors' }
    ];
    expect(ledgerMatches(ledgers[0], 'ನಗದು')).toBe(true);
    expect(searchLedgers(ledgers, 'ರಮೇಶ್').map((l) => l.id)).toEqual(['2']);
    expect(searchLedgers(ledgers, 'ramesh').map((l) => l.id)).toEqual(['2']);

    const tbHits = filterTrialBalanceItems(
      SAMPLE_ITEMS,
      { ...EMPTY_REPORT_CRITERIA, query: 'ನಗದು' },
      (n) => [translateMasterName(n, 'kn', 'match_ui')]
    );
    expect(tbHits.map((i) => i.ledgerId)).toEqual(['l1']);
  });

  it('switches Ledgers/Groups dynamically while keeping UI menus in selected language', async () => {
    render(
      <LanguageProvider>
        <MultiMasterHarness />
      </LanguageProvider>
    );

    // 1) Menus & All Ledgers in Kannada
    fireEvent.click(screen.getByRole('button', { name: 'KN Match UI' }));
    expect(await screen.findByText('ಲಾಭ-ನಷ್ಟ ಖಾತೆ')).toBeTruthy();
    expect(screen.getAllByText('ನಗದು').length).toBeGreaterThan(0);

    // 2) Keep Ledgers in English while UI stays Kannada
    fireEvent.click(screen.getByRole('button', { name: 'KN Ledgers English' }));
    expect(await screen.findByText('Profit & Loss A/c')).toBeTruthy();
    expect(screen.getByText('Cash-in-Hand')).toBeTruthy();
    expect(screen.getByText('ಖಾತೆಗಳನ್ನು ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಇಡಿ')).toBeTruthy();

    // 3) Both Languages together
    fireEvent.click(screen.getByRole('button', { name: 'KN Bilingual' }));
    expect(await screen.findByText('ನಗದು · Cash')).toBeTruthy();

    // 4) Switch to Hindi
    fireEvent.click(screen.getByRole('button', { name: 'HI Match UI' }));
    expect(await screen.findByText('लाभ-हानि खाता')).toBeTruthy();
    expect(screen.getAllByText('नकद').length).toBeGreaterThan(0);
  });

  it('persists local_name column cleanly in SQLite via migration 028 for groups, ledgers & stock items', () => {
    const db = new Database(':memory:');
    db.pragma('foreign_keys = ON');
    const mig = runMigrations(db, ':memory:', path.resolve(__dirname, '../electron/migrations'));
    expect(mig.finalVersion).toBeGreaterThanOrEqual(28);

    const grp = insertGroupQuery(db, {
      id: 'grp_custom',
      name: 'Mysore Debtors',
      local_name: 'ಮೈಸೂರು ಋಣಿಗಳು',
      nature: 'Asset',
      fs_line_code: 'BS.A.C.TR'
    });
    expect(grp.local_name).toBe('ಮೈಸೂರು ಋಣಿಗಳು');

    const led = insertLedgerQuery(db, {
      id: 'led_custom',
      name: 'Kaveri Enterprises',
      local_name: 'ಕಾವೇರಿ ಎಂಟರ್‌ಪ್ರೈಸಸ್',
      group_id: 'grp_custom',
      opening_balance_paise: 0,
      opening_balance_type: 'Dr',
      is_bank_or_cash: 0,
      is_tax_ledger: 0,
      is_active: 1
    });
    expect(led.local_name).toBe('ಕಾವೇರಿ ಎಂಟರ್‌ಪ್ರೈಸಸ್');

    db.prepare(`INSERT INTO units (id, name, symbol, decimal_places) VALUES ('u1', 'Pieces', 'Pcs', 0)`).run();
    const item = insertStockItemQuery(db, {
      id: 'itm_custom',
      name: 'Sona Masoori Rice',
      local_name: 'ಸೋನಾ ಮಸೂರಿ ಅಕ್ಕಿ',
      unit_id: 'u1',
      hsn_code: '1006'
    });
    expect(item.local_name).toBe('ಸೋನಾ ಮಸೂರಿ ಅಕ್ಕಿ');
    db.close();
  });
});
