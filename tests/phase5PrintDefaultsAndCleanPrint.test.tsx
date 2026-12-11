// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import React from 'react';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import { getPrintDefaults, savePrintDefaults } from '../electron/engine/printDefaultsEngine';
import {
  getPresetOptions,
  loadInvoicePrintPrefs
} from '../src/components/print/invoiceOutputConfig';
import { PrintConfigPanel } from '../src/components/print/PrintConfigPanel';
import { ReportHeadingBar } from '../src/components/reports/ReportHeadingBar';
import { LanguageProvider } from '../src/i18n/LanguageContext';

describe('Phase 5: SQLite Print Defaults & Universal Clean Print', () => {
  afterEach(() => {
    cleanup();
    delete (window as any).lekhaDb;
  });

  describe('1. SQLite printDefaultsEngine & migration 035', () => {
    let db: any;

    beforeEach(() => {
      db = new Database(':memory:');
      const initSql = fs.readFileSync(
        path.resolve(__dirname, '../electron/migrations/001_init.sql'),
        'utf-8'
      );
      db.exec(initSql);
      db.prepare(
        `INSERT INTO settings (id, company_name, state, state_code, financial_year_start, financial_year_end, books_beginning_from)
         VALUES ('current', 'Test Co', 'Karnataka', '29', '2025-04-01', '2026-03-31', '2025-04-01')`
      ).run();
      const mig035 = fs.readFileSync(
        path.resolve(__dirname, '../electron/migrations/035_print_defaults.sql'),
        'utf-8'
      );
      db.exec(mig035);
    });

    afterEach(() => {
      db.close();
    });

    it('persists print defaults in settings.print_defaults_json and writes an audit_log entry', () => {
      const customConfig = {
        preset: 'clean_retail',
        templateStyle: 'compact_retail',
        showConsignee: false,
        showHsnSummary: false
      };

      const saved = savePrintDefaults(db, 'taxInvoice', customConfig, 'CA Sharma');
      expect(saved.success).toBe(true);
      expect(saved.defaults.taxInvoice).toEqual(customConfig);

      const loaded = getPrintDefaults(db, 'taxInvoice');
      expect(loaded).toEqual(customConfig);

      const auditRows = db
        .prepare("SELECT entity_type, entity_id, action, performed_by, details_json FROM audit_log WHERE entity_type = 'company_settings'")
        .all();
      expect(auditRows).toHaveLength(1);
      expect(auditRows[0]).toMatchObject({
        entity_type: 'company_settings',
        entity_id: 'print_defaults:taxInvoice',
        action: 'update',
        performed_by: 'CA Sharma'
      });

      const reset = savePrintDefaults(db, 'taxInvoice', null, 'CA Sharma');
      expect(reset.defaults.taxInvoice).toBeUndefined();
      expect(getPrintDefaults(db, 'taxInvoice')).toEqual({});
    });
  });

  describe('2. PrintConfigPanel "Save as Default" & "Reset to Standard" + Auto-Load', () => {
    it('saves custom invoice print settings to dbBridge and reloads them on next open', async () => {
      let storedConfig: Record<string, unknown> | null = null;
      const savePrintDefaultsMock = vi.fn(async (_profile: string, config: Record<string, unknown> | null) => {
        storedConfig = config ? { ...config } : null;
        return { success: true, defaults: storedConfig ? { taxInvoice: storedConfig } : {} };
      });
      const getPrintDefaultsMock = vi.fn(async () => ({
        success: true,
        config: storedConfig || {}
      }));

      (window as any).lekhaDb = {
        savePrintDefaults: savePrintDefaultsMock,
        getPrintDefaults: getPrintDefaultsMock
      };

      const initial = getPresetOptions('clean_retail');
      const onChange = vi.fn();

      render(
        <LanguageProvider>
          <PrintConfigPanel
            options={initial}
            isStockDocument={true}
            onChange={onChange}
            onClose={vi.fn()}
          />
        </LanguageProvider>
      );

      fireEvent.click(screen.getByText('Save as Default'));
      await waitFor(() => {
        expect(savePrintDefaultsMock).toHaveBeenCalledWith('taxInvoice', initial);
        expect(screen.getByText('Saved as Default')).toBeTruthy();
      });

      const reloaded = await loadInvoicePrintPrefs();
      expect(reloaded.preset).toBe('clean_retail');
      expect(reloaded.templateStyle).toBe('compact_retail');
      expect(reloaded.showConsignee).toBe(false);

      fireEvent.click(screen.getByText('Reset to Standard'));
      await waitFor(() => {
        expect(savePrintDefaultsMock).toHaveBeenCalledWith('taxInvoice', null);
        expect(onChange).toHaveBeenCalled();
      });
      const resetArg = onChange.mock.calls[0][0];
      expect(resetArg.preset).toBe('standard_gst');
    });
  });

  describe('3. Universal Clean @media print & Side-by-Side T-Format Preservation', () => {
    it('enforces light ink palette, repeating thead, and 2-column .print-tformat-grid on paper', () => {
      const css = fs.readFileSync(
        path.resolve(__dirname, '../src/theme/printTokens.css'),
        'utf-8'
      );
      expect(css).toContain('@media print');
      expect(css).toContain('--app-bg: #ffffff !important');
      expect(css).toContain('display: table-header-group');
      expect(css).toContain('break-inside: avoid');
      expect(css).toContain('.print-tformat-grid');
      expect(css).toContain('grid-template-columns: 1fr 1fr !important');

      const bsTsx = fs.readFileSync(
        path.resolve(__dirname, '../src/components/reports/TFormatBalanceSheet.tsx'),
        'utf-8'
      );
      const plTsx = fs.readFileSync(
        path.resolve(__dirname, '../src/components/reports/TFormatProfitAndLoss.tsx'),
        'utf-8'
      );
      expect(bsTsx).toContain('print-tformat-grid');
      expect(bsTsx).toContain('print:grid-cols-2');
      expect(plTsx).toContain('print-tformat-grid');
      expect(plTsx).toContain('print:grid-cols-2');
    });

    it('renders company, period and active filterSummary in ReportHeadingBar print header strip', () => {
      render(
        <LanguageProvider>
          <ReportHeadingBar
            title="Balance Sheet"
            companyName="Acme Traders Pvt Ltd"
            gstin="29ABCDE1234F1Z5"
            fromDate="2025-04-01"
            toDate="2026-03-31"
            filterSummary="Scale: Lakhs; Detailed View"
            onBack={vi.fn()}
            onChangePeriod={vi.fn()}
          />
        </LanguageProvider>
      );

      expect(screen.getByText('Acme Traders Pvt Ltd')).toBeTruthy();
      expect(screen.getByText(/Filters: Scale: Lakhs; Detailed View/)).toBeTruthy();
    });
  });
});
