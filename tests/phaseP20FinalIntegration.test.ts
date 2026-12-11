/**
 * LekhaPro: Phase P20 — Final Wiring & Integration Verification
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.resolve(__dirname, '..');

describe('Phase P20: Final Screen Wiring (F4 Voucher Types, F8 Columnar, Movement Matrix, Shortcut Strips)', () => {
  it('wires VoucherTypeSwitcherModal, ColumnarRegisterModal, and ReportShortcutStrip into DayBookView', () => {
    const txt = fs.readFileSync(path.join(ROOT, 'src/components/reports/DayBookView.tsx'), 'utf8');
    expect(txt).toContain('VoucherTypeSwitcherModal');
    expect(txt).toContain('ColumnarRegisterModal');
    expect(txt).toContain('ReportShortcutStrip');
  });

  it('wires ColumnarRegisterModal and ReportShortcutStrip into LedgerStatementView', () => {
    const txt = fs.readFileSync(path.join(ROOT, 'src/components/reports/LedgerStatementView.tsx'), 'utf8');
    expect(txt).toContain('ColumnarRegisterModal');
    expect(txt).toContain('ReportShortcutStrip');
  });

  it('wires ItemMovementMatrixModal and ReportShortcutStrip into StockSummaryView', () => {
    const txt = fs.readFileSync(path.join(ROOT, 'src/components/reports/StockSummaryView.tsx'), 'utf8');
    expect(txt).toContain('ItemMovementMatrixModal');
    expect(txt).toContain('ReportShortcutStrip');
  });
});
