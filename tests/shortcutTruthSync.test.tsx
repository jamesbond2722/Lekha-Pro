// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import { SHORTCUT_DEFINITIONS, detectShortcutConflicts, matchesShortcut } from '../src/shortcuts/shortcutMap';
import { useShortcut } from '../src/shortcuts/useShortcut';
import { _resetShortcutRegistryForTests } from '../src/shortcuts/shortcutRegistry';
import { _resetModalStackForTests } from '../src/shortcuts/modalStack';
import { ModalShell } from '../src/components/common/ModalShell';
import { useReportShortcuts } from '../src/hooks/useReportShortcuts';

function collectSrcText(dir: string): string {
  let out = '';
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out += collectSrcText(full);
    else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name) && !full.includes('shortcutDefinitions') && !full.includes('ribbonShortcuts') && !full.includes('utilityShortcutDefs') && !full.includes('dialogShortcuts') && !full.includes('onboardingShortcuts') && !full.includes('gatewayShortcuts')) {
      out += '\n' + fs.readFileSync(full, 'utf8');
    }
  }
  return out;
}

describe('Phase 3: Shortcut Registry Priority, Truth Sync & Zero Collisions', () => {
  beforeEach(() => {
    _resetShortcutRegistryForTests();
    _resetModalStackForTests();
  });

  afterEach(() => {
    cleanup();
    _resetShortcutRegistryForTests();
    _resetModalStackForTests();
  });

  it('has zero same-scope or cross-scope conflicts across SHORTCUT_DEFINITIONS', () => {
    expect(detectShortcutConflicts(SHORTCUT_DEFINITIONS)).toEqual([]);
  });

  it('matchesShortcut rejects metaKey and enforces shiftKey strictly (while allowing ?)', () => {
    const ctrlW = SHORTCUT_DEFINITIONS.find((s) => s.id === 'tab_close')!;
    const helpQ = SHORTCUT_DEFINITIONS.find((s) => s.id === 'shortcuts_help')!;

    expect(matchesShortcut({ key: 'w', ctrlKey: true }, ctrlW)).toBe(true);
    expect(matchesShortcut({ key: 'w', ctrlKey: true, metaKey: true }, ctrlW)).toBe(false);
    expect(matchesShortcut({ key: 'w', ctrlKey: true, shiftKey: true }, ctrlW)).toBe(false);
    expect(matchesShortcut({ key: '?', shiftKey: true }, helpQ)).toBe(true);
    expect(matchesShortcut({ key: '?', metaKey: true }, helpQ)).toBe(false);
  });

  it('verifies every non-dialog/non-gateway defined action has a live handler in src/', () => {
    const srcCorpus = collectSrcText(path.resolve(process.cwd(), 'src'));
    const missing: string[] = [];

    for (const def of SHORTCUT_DEFINITIONS) {
      if (def.scope === 'gateway' || def.scope === 'dialog') continue;
      if (!srcCorpus.includes(def.action)) {
        missing.push(`${def.id} (${def.action})`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('respects element/grid e.preventDefault() BEFORE global shortcuts (Esc step-back, Alt+C inline, single Ctrl+A)', () => {
    const onGridEsc = vi.fn();
    const onGlobalEsc = vi.fn();
    const onGridAltC = vi.fn();
    const onGlobalAltC = vi.fn();
    const onGridSave = vi.fn();
    const onVoucherSave = vi.fn();

    function GridHarness() {
      useShortcut({
        scope: 'global',
        handlers: {
          cancel_or_back: onGlobalEsc,
          create_master: onGlobalAltC
        }
      });
      useShortcut({
        scope: 'voucher',
        includeGlobal: false,
        handlers: {
          save_voucher: onVoucherSave
        }
      });

      return (
        <input
          aria-label="Grid Cell"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              onGridEsc();
            } else if (e.altKey && e.key.toLowerCase() === 'c') {
              e.preventDefault();
              onGridAltC();
            } else if (e.ctrlKey && e.key.toLowerCase() === 'a') {
              e.preventDefault();
              onGridSave();
            }
          }}
        />
      );
    }

    const { getByLabelText } = render(<GridHarness />);
    const input = getByLabelText('Grid Cell');
    input.focus();

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onGridEsc).toHaveBeenCalledTimes(1);
    expect(onGlobalEsc).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: 'c', altKey: true });
    expect(onGridAltC).toHaveBeenCalledTimes(1);
    expect(onGlobalAltC).not.toHaveBeenCalled();

    // Single-path Ctrl+A: grid handles it once, VoucherFooter does NOT double-fire
    fireEvent.keyDown(input, { key: 'a', ctrlKey: true });
    expect(onGridSave).toHaveBeenCalledTimes(1);
    expect(onVoucherSave).not.toHaveBeenCalled();
  });

  it('routes Ctrl+1..9 to tab jump (zero collision with Alt+2 duplicate) and blocks Alt+T/Ctrl+N/Ctrl+1 while modal is open', () => {
    const onTabJump = vi.fn();
    const onDuplicate = vi.fn();
    const onTools = vi.fn();
    const onCalc = vi.fn();

    function Harness({ modalOpen }: { modalOpen: boolean }) {
      useShortcut({
        scope: 'global',
        handlers: {
          tab_jump_1_9: onTabJump,
          open_tools: onTools,
          toggle_calculator: onCalc
        }
      });
      useShortcut({
        scope: 'voucher',
        includeGlobal: false,
        handlers: {
          duplicate_voucher: onDuplicate
        }
      });
      return (
        <ModalShell isOpen={modalOpen} onDismiss={vi.fn()} ariaLabel="Test Modal">
          <button type="button">OK</button>
        </ModalShell>
      );
    }

    const { rerender } = render(<Harness modalOpen={false} />);

    // Ctrl+2 jumps tab; Alt+2 duplicates voucher (zero collision!)
    fireEvent.keyDown(document.body, { key: '2', ctrlKey: true });
    expect(onTabJump).toHaveBeenCalledTimes(1);
    expect(onDuplicate).not.toHaveBeenCalled();

    fireEvent.keyDown(document.body, { key: '2', altKey: true });
    expect(onDuplicate).toHaveBeenCalledTimes(1);
    expect(onTabJump).toHaveBeenCalledTimes(1);

    // When modal opens, Alt+T, Ctrl+N, and Ctrl+1 are strictly blocked
    rerender(<Harness modalOpen={true} />);
    fireEvent.keyDown(document.body, { key: 't', altKey: true });
    fireEvent.keyDown(document.body, { key: 'n', ctrlKey: true });
    fireEvent.keyDown(document.body, { key: '1', ctrlKey: true });

    expect(onTools).not.toHaveBeenCalled();
    expect(onCalc).not.toHaveBeenCalled();
    expect(onTabJump).toHaveBeenCalledTimes(1);
  });

  it('wires all report shortcuts via useReportShortcuts (Ctrl+F, Alt+F1, Alt+F12, Alt+2, Alt+X, Alt+R, Alt+U)', () => {
    const spies = {
      onFocusSearch: vi.fn(),
      onToggleDetailed: vi.fn(),
      onOpenMultiFilter: vi.fn(),
      onDuplicateVoucher: vi.fn(),
      onCancelVoucher: vi.fn(),
      onRemoveLine: vi.fn(),
      onRestoreLines: vi.fn()
    };

    function ReportHarness() {
      useReportShortcuts(spies);
      return <div>Report</div>;
    }

    render(<ReportHarness />);
    fireEvent.keyDown(document.body, { key: 'f', ctrlKey: true });
    fireEvent.keyDown(document.body, { key: 'F1', altKey: true });
    fireEvent.keyDown(document.body, { key: 'F12', altKey: true });
    fireEvent.keyDown(document.body, { key: '2', altKey: true });
    fireEvent.keyDown(document.body, { key: 'x', altKey: true });
    fireEvent.keyDown(document.body, { key: 'r', altKey: true });
    fireEvent.keyDown(document.body, { key: 'u', altKey: true });

    expect(spies.onFocusSearch).toHaveBeenCalledTimes(1);
    expect(spies.onToggleDetailed).toHaveBeenCalledTimes(1);
    expect(spies.onOpenMultiFilter).toHaveBeenCalledTimes(1);
    expect(spies.onDuplicateVoucher).toHaveBeenCalledTimes(1);
    expect(spies.onCancelVoucher).toHaveBeenCalledTimes(1);
    expect(spies.onRemoveLine).toHaveBeenCalledTimes(1);
    expect(spies.onRestoreLines).toHaveBeenCalledTimes(1);
  });
});
