import React from 'react';

export type MarkColorSlot = 1 | 2 | 3 | 4;

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  widthClass?: string;
  render: (row: T, index: number) => React.ReactNode;
}

export interface DataTableProps<T> {
  ariaLabel: string;
  columns: ReadonlyArray<DataTableColumn<T>>;
  rows: ReadonlyArray<T>;
  getRowKey: (row: T, index: number) => string;
  selectedIndex?: number;
  markedColors?: ReadonlyMap<string, MarkColorSlot>;
  density?: 'compact' | 'comfortable';
  onRowClick?: (row: T, index: number) => void;
  onRowDoubleClick?: (row: T, index: number) => void;
  footerSlot?: React.ReactNode;
}

const MARK_ROW_STYLES: Record<MarkColorSlot, string> = {
  1: 'bg-mark-1-soft border-l-[3px] border-l-mark-1',
  2: 'bg-mark-2-soft border-l-[3px] border-l-mark-2',
  3: 'bg-mark-3-soft border-l-[3px] border-l-mark-3',
  4: 'bg-mark-4-soft border-l-[3px] border-l-mark-4',
};

export function DataTable<T>({
  ariaLabel,
  columns,
  rows,
  getRowKey,
  selectedIndex = -1,
  markedColors,
  density = 'compact',
  onRowClick,
  onRowDoubleClick,
  footerSlot,
}: DataTableProps<T>) {
  const cellPad = density === 'compact' ? 'py-1.5 px-2.5 text-sm' : 'py-2.5 px-3 text-base';

  return (
    <div className="w-full overflow-x-auto bg-surface border-b border-line">
      <table aria-label={ariaLabel} className="w-full border-collapse text-left">
        <thead className="sticky top-0 z-10 bg-surface-subtle border-b border-line text-xs font-semibold text-fg-secondary">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={`py-2 px-2.5 whitespace-nowrap ${col.widthClass || ''} ${
                  col.align === 'right'
                    ? 'text-right'
                    : col.align === 'center'
                      ? 'text-center'
                      : 'text-left'
                }`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row, idx) => {
            const key = getRowKey(row, idx);
            const mark = markedColors?.get(key);
            const isSelected = idx === selectedIndex;
            const rowTone = mark
              ? MARK_ROW_STYLES[mark]
              : isSelected
                ? 'bg-row-selected border-l-[3px] border-l-accent'
                : 'hover:bg-row-hover border-l-[3px] border-l-transparent';

            return (
              <tr
                key={key}
                data-row-index={idx}
                aria-selected={isSelected}
                onClick={() => onRowClick?.(row, idx)}
                onDoubleClick={() => onRowDoubleClick?.(row, idx)}
                className={`transition-colors cursor-pointer ${rowTone}`}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`${cellPad} ${
                      col.align === 'right'
                        ? 'text-right lp-num'
                        : col.align === 'center'
                          ? 'text-center'
                          : 'text-left'
                    }`}
                  >
                    {col.render(row, idx)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
        {footerSlot && (
          <tfoot className="bg-surface-subtle border-t-2 border-line font-semibold text-sm text-fg">
            {footerSlot}
          </tfoot>
        )}
      </table>
    </div>
  );
}
