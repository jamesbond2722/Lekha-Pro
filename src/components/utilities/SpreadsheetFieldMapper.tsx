import React from 'react';
import { Sparkles } from 'lucide-react';
import type { ColumnMapping, ParsedSpreadsheetTable } from '../../services/spreadsheetImportParser';

interface FieldDef {
  key: string;
  label: string;
  required?: boolean;
}

interface Props {
  table: ParsedSpreadsheetTable;
  fields: readonly FieldDef[];
  columnMap: ColumnMapping;
  onChangeColumn: (key: string, header: string) => void;
  onAnalyze: () => void;
}

export const SpreadsheetFieldMapper: React.FC<Props> = ({
  table,
  fields,
  columnMap,
  onChangeColumn,
  onAnalyze
}) => (
  <div className="bg-surface-subtle border border-line rounded-xl p-4 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="text-xs font-semibold text-fg flex items-center gap-1.5">
        <Sparkles className="w-3.5 h-3.5 text-accent" />
        <span>Column Mapping ({table.rows.length} row(s) detected)</span>
      </div>
      <button
        type="button"
        onClick={onAnalyze}
        className="px-4 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold hover:opacity-95 transition shadow-sm"
      >
        Analyze &amp; Preview Import →
      </button>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
      {fields.map((field) => {
        const chosenHeader = columnMap[field.key] || '';
        const colIdx = chosenHeader ? table.headers.indexOf(chosenHeader) : -1;
        const sampleVal = colIdx >= 0 && table.rows[0] ? table.rows[0][colIdx] : '';
        return (
          <div key={field.key} className="bg-surface border border-line rounded-lg p-2.5 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-medium text-fg">
                {field.label}{field.required ? ' *' : ''}
              </span>
              {sampleVal && (
                <span className="text-[11px] text-fg-muted truncate max-w-[110px]" title={sampleVal}>
                  e.g. {sampleVal}
                </span>
              )}
            </div>
            <select
              aria-label={`Map column for ${field.label}`}
              value={chosenHeader}
              onChange={(e) => onChangeColumn(field.key, e.target.value)}
              className="w-full bg-app border border-line rounded-md px-2 py-1 text-xs text-fg"
            >
              <option value="">-- Ignore --</option>
              {table.headers.map((h) => (
                <option key={h} value={h}>{h}</option>
              ))}
            </select>
          </div>
        );
      })}
    </div>
  </div>
);
