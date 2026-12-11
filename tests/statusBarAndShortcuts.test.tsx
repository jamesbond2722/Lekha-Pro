// @vitest-environment jsdom
import React from 'react';
import * as fs from 'fs';
import * as path from 'path';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StatusBar } from '../src/components/layout/StatusBar';
import { ShortcutsModal } from '../src/components/modals/ShortcutsModal';

const mockSetShortcuts = vi.fn();
const mockSetGlossary = vi.fn();
let modalOpen = true;

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: {
      name: 'Traders Co',
      fileName: 'Traders_Co.lekha',
      filePath: 'C:\\Lekha\\Traders_Co.lekha'
    },
    activeTab: { id: 'tab_daybook', title: 'Day Book', view: 'daybook' },
    currentDate: '2026-11-25',
    isVisualMode: true,
    isShortcutsModalOpen: modalOpen,
    setIsShortcutsModalOpen: mockSetShortcuts,
    setIsGlossaryModalOpen: mockSetGlossary,
    isVoucherModalOpen: false,
    isMasterModalOpen: false
  })
}));

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: { displayName: 'Ramesh', role: 'Owner' }
  })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  modalOpen = true;
});

function walkCode(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkCode(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe('Phase N3: single shortcut registry, StatusBar, and F1 Help', () => {
  it('routes all shortcut imports through src/shortcuts/shortcutMap.ts', () => {
    const root = path.resolve(__dirname, '..');
    const files = [...walkCode(path.join(root, 'src')), ...walkCode(path.join(root, 'tests'))];
    const importRe = /from\s+['"][^'"]*shortcutDefinitions['"]/;
    const directImporters = files
      .filter((f) => path.basename(f) !== 'shortcutMap.ts')
      .filter((f) => importRe.test(fs.readFileSync(f, 'utf8')));

    expect(directImporters).toEqual([]);
  });

  it('renders StatusBar with file name, mode, role, and opens F1 Help and Glossary', () => {
    render(<StatusBar />);
    expect(screen.getByText('Offline SQLite')).toBeTruthy();
    expect(screen.getByText('Traders_Co.lekha')).toBeTruthy();
    expect(screen.getByText('FY 26-27')).toBeTruthy();
    expect(screen.getByText('Screen: Day Book')).toBeTruthy();
    expect(screen.getByText('Mode: Guided')).toBeTruthy();
    expect(screen.getByText('Ramesh (Owner)')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /F1 Help/i }));
    expect(mockSetShortcuts).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getByRole('button', { name: /Glossary/i }));
    expect(mockSetGlossary).toHaveBeenCalledWith(true);
  });

  it('filters shortcuts in F1 Help modal and links to Accounting Glossary', () => {
    render(<ShortcutsModal />);
    const search = screen.getByLabelText('Filter keyboard shortcuts') as HTMLInputElement;

    fireEvent.change(search, { target: { value: 'F8' } });
    expect(screen.getByText('F8')).toBeTruthy();

    fireEvent.change(search, { target: { value: 'xyznonexistent' } });
    expect(screen.getByText(/No shortcuts matched/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Accounting Glossary/i }));
    expect(mockSetShortcuts).toHaveBeenCalledWith(false);
    expect(mockSetGlossary).toHaveBeenCalledWith(true);
  });
});
