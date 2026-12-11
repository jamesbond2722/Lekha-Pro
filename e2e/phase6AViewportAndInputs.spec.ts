import { test, expect } from '@playwright/test';
import { launchLekhaApp, dismissOwnerSetup } from './helpers/electronApp';

test.describe('Phase 6A: 1092x614 Laptop DPI Viewport & Sticky Voucher Chrome', () => {
  test('renders Gateway, Sales Voucher (sticky footer), and Trial Balance cleanly at 1092x614 with zero horizontal overflow', async () => {
    const launch = await launchLekhaApp();
    try {
      const { page } = launch;
      await page.setViewportSize({ width: 1092, height: 614 });
      await dismissOwnerSetup(page);

      await expect(page.getByRole('button', { name: /Create New Company/i })).toBeVisible({ timeout: 20_000 });
      await page.keyboard.press('c');
      await page.locator('#wizard-company-name').fill('Viewport Check Traders');
      await page.getByRole('button', { name: /Next \(Enter\)/i }).click();
      await page.getByPlaceholder('e.g. Ramesh Patel').fill('Patel');
      await page.getByRole('button', { name: /Create Company/i }).click();
      await expect(page.getByText('Gateway of LekhaPro')).toBeVisible({ timeout: 20_000 });

      // 1. Gateway screen: zero horizontal overflow on document shell
      const gatewayOverflow = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
        headerH: document.querySelector('header')?.getBoundingClientRect().height ?? 0,
        stripH: document.querySelector('nav[aria-label="Function keys"]')?.getBoundingClientRect().height ?? 0
      }));
      expect(gatewayOverflow.scrollW).toBeLessThanOrEqual(gatewayOverflow.clientW + 2);
      expect(gatewayOverflow.headerH).toBeLessThanOrEqual(60);
      expect(gatewayOverflow.stripH).toBeLessThanOrEqual(48);

      // 2. Sales Voucher (F8): Save button in VoucherFooter must be visible inside 614px height without scrolling
      await page.keyboard.press('F8');
      const saveBtn = page.getByRole('button', { name: /Save|Accept|Post/i }).last();
      await expect(saveBtn).toBeVisible({ timeout: 10_000 });
      const saveBox = await saveBtn.boundingBox();
      expect(saveBox).not.toBeNull();
      expect((saveBox?.y ?? 999) + (saveBox?.height ?? 0)).toBeLessThanOrEqual(614);

      const voucherOverflow = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth
      }));
      expect(voucherOverflow.scrollW).toBeLessThanOrEqual(voucherOverflow.clientW + 2);

      // 3. Trial Balance via Alt+G: zero shell overflow
      await page.keyboard.press('Alt+g');
      const gotoInput = page.locator('[role="dialog"] input').first();
      await expect(gotoInput).toBeVisible({ timeout: 5_000 });
      await gotoInput.fill('Trial Balance');
      await page.keyboard.press('Enter');
      await expect(page.getByText(/Trial Balance/i).first()).toBeVisible({ timeout: 10_000 });

      const tbOverflow = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth
      }));
      expect(tbOverflow.scrollW).toBeLessThanOrEqual(tbOverflow.clientW + 2);
    } finally {
      await launch.close();
    }
  });
});
