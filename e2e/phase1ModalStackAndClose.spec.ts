import { test, expect } from '@playwright/test';
import { launchLekhaApp, dismissOwnerSetup } from './helpers/electronApp';

test.describe('Phase 1: ModalShell focus trap, critical stack & root X close', () => {
  test('handles window X cleanly on Welcome screen and closes on Y', async () => {
    const launch = await launchLekhaApp();
    try {
      const { app, page } = launch;
      await dismissOwnerSetup(page);
      await expect(page.getByRole('button', { name: /Create New Company/i })).toBeVisible({ timeout: 20_000 });

      // Simulate clicking window X on the main BrowserWindow
      await app.evaluate(({ BrowserWindow }) => {
        const win = BrowserWindow.getAllWindows()[0];
        win?.close();
      });

      // ExitConfirmModal opens as critical alertdialog with safe default "No, Stay (Esc)"
      const exitDialog = page.locator('[role="alertdialog"][data-modal-priority="critical"]');
      await expect(exitDialog).toBeVisible({ timeout: 5_000 });
      await expect(page.getByRole('button', { name: /No, Stay/i })).toBeFocused();

      // Confirming with Y closes the Electron window cleanly
      const pageClosed = page.waitForEvent('close', { timeout: 10_000 });
      await page.keyboard.press('y').catch(() => {});
      await pageClosed;
    } finally {
      await launch.close();
    }
  });

  test('traps Tab 40x, stacks ExitConfirmModal above Export modal, and blocks background keys', async () => {
    const launch = await launchLekhaApp();
    try {
      const { app, page } = launch;
      await page.setViewportSize({ width: 1280, height: 720 });
      await dismissOwnerSetup(page);

      await expect(page.getByRole('button', { name: /Create New Company/i })).toBeVisible({ timeout: 20_000 });
      await page.keyboard.press('c');
      await page.locator('#wizard-company-name').fill('Modal Stack Traders');
      await page.getByRole('button', { name: /Next \(Enter\)/i }).click();
      await page.getByPlaceholder('e.g. Ramesh Patel').fill('Patel');
      await page.getByRole('button', { name: /Create Company/i }).click();
      await expect(page.getByText('Gateway of LekhaPro')).toBeVisible({ timeout: 20_000 });

      // Open ExitConfirmModal via Ctrl+Q
      await page.keyboard.press('Control+q');
      const exitDialog = page.locator('[role="alertdialog"][data-modal-priority="critical"]');
      await expect(exitDialog).toBeVisible({ timeout: 5_000 });
      await expect(page.getByRole('button', { name: /No, Stay/i })).toBeFocused();

      // Tab 40x must never escape the critical modal
      for (let i = 0; i < 40; i++) {
        await page.keyboard.press('Tab');
        const inside = await page.evaluate(() => {
          const top = document.querySelector('[role="alertdialog"][data-modal-priority="critical"]');
          return Boolean(top && document.activeElement && top.contains(document.activeElement));
        });
        expect(inside).toBe(true);
      }

      // Background keys (F8, Alt+1) must not leak
      await page.keyboard.press('F8');
      await page.keyboard.press('Alt+1');
      await expect(page.getByText(/Sales Voucher/i)).not.toBeVisible();

      // Dismiss ExitConfirmModal with Escape
      await page.keyboard.press('Escape');
      await expect(exitDialog).not.toBeVisible({ timeout: 5_000 });

      // Open Trial Balance -> Export (Alt+E) Custom Export -> click window X -> ExitConfirmModal stacks ABOVE it
      await page.keyboard.press('t');
      const exportBtn = page.getByTestId('custom-export-btn');
      await expect(exportBtn).toBeVisible({ timeout: 5_000 });
      await exportBtn.click();
      await expect(page.locator('[data-modal-root="true"]')).toHaveCount(1, { timeout: 5_000 });

      await app.evaluate(({ BrowserWindow }) => {
        const win = BrowserWindow.getAllWindows()[0];
        win?.close();
      });

      await expect(exitDialog).toBeVisible({ timeout: 5_000 });
      await expect(page.locator('[data-modal-root="true"]')).toHaveCount(2);
      const zIndex = await exitDialog.evaluate((el) => Number(getComputedStyle(el).zIndex));
      expect(zIndex).toBeGreaterThanOrEqual(2000);

      // Esc closes ExitConfirmModal first, keeping Custom Export open underneath
      await page.keyboard.press('Escape');
      await expect(exitDialog).not.toBeVisible({ timeout: 5_000 });
      await expect(page.locator('[data-modal-root="true"]')).toHaveCount(1);
    } finally {
      await launch.close();
    }
  });
});
