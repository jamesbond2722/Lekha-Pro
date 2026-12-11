/**
 * src/shared/exportColumnTypes.ts
 * ---------------------------------------------------------------------------
 * Phase 4A Typed Export Column Definitions (E2 / Section 5.2):
 *   - Single source of truth for column types across Screen tables, Excel
 *     (.xlsx), CSV, PDF, Print, and JSON exports.
 * ---------------------------------------------------------------------------
 */

export type ExportCellType = 'text' | 'date' | 'money' | 'balanceDrCr' | 'qty' | 'id';

export interface TypedExportColumn {
  key: string;
  header: string;
  type: ExportCellType;
  align: 'left' | 'right' | 'center';
  blankWhenZero?: boolean;
  total?: boolean;
}
