import { describe, it, expect, vi } from 'vitest';

describe('Grid Navigation Coordinate Transitions', () => {
  const getNextCell = (row: number, col: number, rowCount: number, colCount: number) => {
    if (col < colCount - 1) {
      return { row, col: col + 1, addedRow: false };
    }
    if (row < rowCount - 1) {
      return { row: row + 1, col: 0, addedRow: false };
    }
    return { row: row + 1, col: 0, addedRow: true };
  };

  const getPrevCell = (row: number, col: number, colCount: number) => {
    if (col > 0) {
      return { row, col: col - 1, cancelled: false };
    }
    if (row > 0) {
      return { row: row - 1, col: colCount - 1, cancelled: false };
    }
    return { row: 0, col: 0, cancelled: true };
  };

  it('moves Enter to the next column and advances rows', () => {
    const rowCount = 2;
    const colCount = 3;

    // (0, 0) -> (0, 1)
    expect(getNextCell(0, 0, rowCount, colCount)).toEqual({ row: 0, col: 1, addedRow: false });
    // (0, 1) -> (0, 2)
    expect(getNextCell(0, 1, rowCount, colCount)).toEqual({ row: 0, col: 2, addedRow: false });
    // (0, 2) -> (1, 0)
    expect(getNextCell(0, 2, rowCount, colCount)).toEqual({ row: 1, col: 0, addedRow: false });
    // (1, 2) [last cell of last row] -> adds row and goes to (2, 0)
    expect(getNextCell(1, 2, rowCount, colCount)).toEqual({ row: 2, col: 0, addedRow: true });
  });

  it('steps Esc back to the previous column and previous row', () => {
    const colCount = 3;

    // (1, 2) -> (1, 1)
    expect(getPrevCell(1, 2, colCount)).toEqual({ row: 1, col: 1, cancelled: false });
    // (1, 0) -> (0, 2)
    expect(getPrevCell(1, 0, colCount)).toEqual({ row: 0, col: 2, cancelled: false });
    // (0, 1) -> (0, 0)
    expect(getPrevCell(0, 1, colCount)).toEqual({ row: 0, col: 0, cancelled: false });
    // (0, 0) -> cancels
    expect(getPrevCell(0, 0, colCount)).toEqual({ row: 0, col: 0, cancelled: true });
  });

  it('filters SearchableSelect options by label and subLabel', () => {
    const options = [
      { id: '1', label: 'Cash in Hand', subLabel: 'Cash-in-Hand' },
      { id: '2', label: 'HDFC Bank A/c', subLabel: 'Bank Accounts' },
      { id: '3', label: 'Sales Account', subLabel: 'Sales Accounts' },
      { id: '4', label: 'Acme Traders (Debtor)', subLabel: 'Sundry Debtors' }
    ];

    const filterOptions = (q: string) => {
      const query = q.toLowerCase();
      return options.filter(
        opt => opt.label.toLowerCase().includes(query) || (opt.subLabel && opt.subLabel.toLowerCase().includes(query))
      );
    };

    expect(filterOptions('hdfc')).toHaveLength(1);
    expect(filterOptions('hdfc')[0].id).toBe('2');

    // Matches sublabel
    expect(filterOptions('sundry')).toHaveLength(1);
    expect(filterOptions('sundry')[0].id).toBe('4');

    // Matches both
    expect(filterOptions('account')).toHaveLength(2);
  });
});
