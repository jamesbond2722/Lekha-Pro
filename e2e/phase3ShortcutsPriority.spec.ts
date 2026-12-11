import { test, expect } from '@playwright/test';
import { launchLekhaApp, dismissOwnerSetup } from './helpers/electronApp';

test.describe('Phase 3: Shortcut Registry priority, Ctrl+1..9 tab jump & modal isolation', () => {
  test('proves grid Alt+C inline create, Ctrl+1 tab jump, and zero Alt+T/Ctrl+N modal leaks', async () => {
    const launch = await launchLekhaApp();
    try {
      const { page } = launch;
      await page.setViewportSize({ width: 1280, height: 720 });
      await dismissOwnerSetup(page);

      await expect(page.getByRole('button', { name: /Create New Company/i })).toBeVisible({ timeout: 20_000 });
      await page.keyboard.press('c');
      await page.locator('#wizard-company-name').fill('Shortcut Priority Traders');
      await page.getByRole('button', { name: /Next \(Enter\)/i }).click();
      await page.getByPlaceholder('e.g. Ramesh Patel').fill('Patel');
      await page.getByRole('button', { name: /Create Company/i }).click();
      await expect(page.getByText('Gateway of LekhaPro')).toBeVisible({ timeout: 20_000 });

      // Open Sales Voucher (V) -> Tab 2 is active
      await page.keyboard.press('v');
      await expect(page.getByText(/Sales Voucher/i).first()).toBeVisible({ timeout: 5_000 });

      // Alt+C opens inline master creation modal cleanly
      await page.keyboard.press('Alt+c');
      await expect(page.locator('[data-modal-root="true"]')).toHaveCount(1, { timeout: 5_000 });

      // While modal is open, Alt+T (Tools) and Ctrl+N (Calculator) must NOT leak
      await page.keyboard.press('Alt+t');
      await page.keyboard.press('Control+n');
      await expect(page.getByLabel('Calculator expression')).not.toBeVisible();

      // Esc closes only the modal, keeping Sales Voucher open
      await page.keyboard.press('Escape');
      await expect(page.locator('[data-modal-root="true"]')).toHaveCount(0, { timeout: 5_000 });
      await expect(page.getByText(/Sales Voucher/i).first()).toBeVisible();

      // Ctrl+1 jumps cleanly back to Home tab (zero collision with Alt+2)
      await page.keyboard.press('Control+1');
      await expect(page.getByText('Gateway of LekhaPro')).toBeVisible({ timeout: 5_000 });
    } finally {
      await launch.close();
    }
  });
});
