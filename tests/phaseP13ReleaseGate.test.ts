/**
 * LekhaPro: Phase P13 — Final Release Gate Smoke Checks
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { formatDateToDisplay, formatPaise, formatQty } from '../src/utils/formatters';

const ROOT = path.resolve(__dirname, '..');

describe('Phase P13: Final Release Gate', () => {
  it('verifies single shared date, money, and quantity formatters', () => {
    expect(formatDateToDisplay('2026-04-20')).toBeTruthy();
    expect(formatPaise(125050)).toContain('1,250.50');
    expect(formatQty(12500, 2)).toContain('12.5');
  });

  it('includes dead-button, encoding, and clipboard guardrail scripts', () => {
    expect(fs.existsSync(path.join(ROOT, 'scripts/check-dead-buttons.mjs'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'scripts/check-encoding.mjs'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'scripts/check-no-direct-clipboard.mjs'))).toBe(true);
  });

  it('includes the Phase P13 offline Windows release checklist', () => {
    expect(fs.existsSync(path.join(ROOT, 'docs/P13_RELEASE_GATE_CHECKLIST.md'))).toBe(true);
  });
});
