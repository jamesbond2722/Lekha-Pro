import { describe, it, expect, vi } from 'vitest';

describe('KeyboardList Navigation Logic', () => {
  const sampleItems = [
    { id: '1', name: 'Bank Account' },
    { id: '2', name: 'Cash in Hand' },
    { id: '3', name: 'Duties & Taxes' },
    { id: '4', name: 'Sales Account' },
    { id: '5', name: 'Sundry Debtors' },
    { id: '6', name: 'Sundry Creditors' }
  ];

  it('clamps indices strictly within item bounds', () => {
    const clamp = (idx: number, len: number) => Math.max(0, Math.min(idx, len - 1));

    expect(clamp(-5, sampleItems.length)).toBe(0);
    expect(clamp(0, sampleItems.length)).toBe(0);
    expect(clamp(2, sampleItems.length)).toBe(2);
    expect(clamp(10, sampleItems.length)).toBe(sampleItems.length - 1);
  });

  it('handles Up/Down, PageUp/PageDown, Home/End steps correctly', () => {
    const pageSize = 3;
    let currentIdx = 0;

    const navigate = (key: string, idx: number, len: number) => {
      switch (key) {
        case 'ArrowDown': return Math.min(idx + 1, len - 1);
        case 'ArrowUp': return Math.max(idx - 1, 0);
        case 'PageDown': return Math.min(idx + pageSize, len - 1);
        case 'PageUp': return Math.max(idx - pageSize, 0);
        case 'Home': return 0;
        case 'End': return len - 1;
        default: return idx;
      }
    };

    currentIdx = navigate('ArrowDown', currentIdx, sampleItems.length);
    expect(currentIdx).toBe(1);

    currentIdx = navigate('PageDown', currentIdx, sampleItems.length);
    expect(currentIdx).toBe(4);

    currentIdx = navigate('End', currentIdx, sampleItems.length);
    expect(currentIdx).toBe(5);

    currentIdx = navigate('ArrowDown', currentIdx, sampleItems.length);
    expect(currentIdx).toBe(5); // cannot exceed end

    currentIdx = navigate('PageUp', currentIdx, sampleItems.length);
    expect(currentIdx).toBe(2);

    currentIdx = navigate('Home', currentIdx, sampleItems.length);
    expect(currentIdx).toBe(0);

    currentIdx = navigate('ArrowUp', currentIdx, sampleItems.length);
    expect(currentIdx).toBe(0); // cannot go below 0
  });

  it('matches typeahead prefixes and substrings accurately', () => {
    const findTypeaheadMatch = (query: string, items: typeof sampleItems) => {
      const q = query.toLowerCase();
      // First try startsWith
      const match = items.findIndex(item => item.name.toLowerCase().startsWith(q));
      if (match !== -1) return match;
      // Then try includes
      return items.findIndex(item => item.name.toLowerCase().includes(q));
    };

    // Starts with 'c' -> Cash in Hand (idx 1)
    expect(findTypeaheadMatch('c', sampleItems)).toBe(1);

    // Starts with 'sa' -> Sales Account (idx 3)
    expect(findTypeaheadMatch('sa', sampleItems)).toBe(3);

    // Substring 'debt' -> Sundry Debtors (idx 4)
    expect(findTypeaheadMatch('debt', sampleItems)).toBe(4);

    // Substring 'cred' -> Sundry Creditors (idx 5)
    expect(findTypeaheadMatch('cred', sampleItems)).toBe(5);

    // Non-existent
    expect(findTypeaheadMatch('xyz', sampleItems)).toBe(-1);
  });
});
