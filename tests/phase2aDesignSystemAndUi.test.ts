import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  pushToast,
  dismissToast,
  getActiveToasts,
  getNotificationHistory,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  clearNotificationHistory,
} from '../src/services/notificationStore';

describe('Phase 2A: Design System Tokens & Shared UI Primitives', () => {
  it('defines semantic row hover, selected, and 4-colour mark tokens in themes.css', () => {
    const css = fs.readFileSync(path.resolve('src/theme/themes.css'), 'utf8');
    expect(css).toContain('--row-hover:');
    expect(css).toContain('--row-selected:');
    expect(css).toContain('--mark-1:');
    expect(css).toContain('--mark-2:');
    expect(css).toContain('--mark-3:');
    expect(css).toContain('--mark-4:');
    expect(css).toContain('--row-height-compact:');
    expect(css).toContain('--row-height-comfortable:');
  });

  it('uses zero hard-coded hex or Tailwind palette colours inside src/components/ui/*', () => {
    const uiDir = path.resolve('src/components/ui');
    const hexRe = /#[0-9a-fA-F]{3,8}/;
    const paletteRe = /(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950)/;

    for (const file of fs.readdirSync(uiDir)) {
      const content = fs.readFileSync(path.join(uiDir, file), 'utf8');
      expect(content, `${file} contains raw hex colour`).not.toMatch(hexRe);
      expect(content, `${file} contains raw palette shade`).not.toMatch(paletteRe);
    }
  });

  it('manages Toast & Notification History in memory/SQLite bridge without localStorage', () => {
    const storeCode = fs.readFileSync(path.resolve('src/services/notificationStore.ts'), 'utf8');
    expect(storeCode).not.toContain('localStorage');

    clearNotificationHistory();
    const id = pushToast({
      tone: 'success',
      title: 'Excel exported',
      detail: 'Saved to Documents/LekhaPro/Exports',
      autoCloseMs: 0,
    });
    expect(getActiveToasts().some((t) => t.id === id)).toBe(true);
    expect(getNotificationHistory()).toHaveLength(1);
    expect(getUnreadNotificationCount()).toBe(1);

    markAllNotificationsRead();
    expect(getUnreadNotificationCount()).toBe(0);

    dismissToast(id);
    expect(getActiveToasts()).toHaveLength(0);
    clearNotificationHistory();
  });

  it('keeps GatewayLayout.tsx under 300 lines after extracting GatewayViewRouter.tsx', () => {
    const layoutLines = fs.readFileSync(path.resolve('src/components/layout/GatewayLayout.tsx'), 'utf8').splitlines?.length
      ?? fs.readFileSync(path.resolve('src/components/layout/GatewayLayout.tsx'), 'utf8').split('
').length;
    expect(layoutLines).toBeLessThan(300);
  });
});
