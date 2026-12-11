import { test, expect } from '@playwright/test';
import { launchLekhaApp, dismissOwnerSetup } from './helpers/electronApp';

test.describe('Phase 9: Competitive Differentiators Live E2E', () => {
  test('verifies Ctrl+K smart search, POS Cash Memo barcode counter, Banking Auto-Rules & Cloud Mirror / CA Pack', async () => {
    const launch = await launchLekhaApp();

    try {
      const { page } = launch;
      await page.setViewportSize({ width: 1280, height: 760 });
      await dismissOwnerSetup(page);

      await expect(page.getByRole('button', { name: /Create New Company/i })).toBeVisible({ timeout: 20_000 });
      await page.keyboard.press('c');
      await page.locator('#wizard-company-name').fill('Phase 9 Flagship Traders');
      await page.getByRole('button', { name: /Next \(Enter\)/i }).click();
      await page.getByPlaceholder('e.g. Ramesh Patel').fill('Patel');
      await page.getByRole('button', { name: /Create Company/i }).click();
      await expect(page.getByText('Gateway of LekhaPro')).toBeVisible({ timeout: 20_000 });

      // 1. Ctrl+K opens Smart Go To search
      await page.keyboard.press('Control+k');
      const gotoInput = page.getByLabel('Go To search');
      await expect(gotoInput).toBeVisible({ timeout: 5_000 });
      await gotoInput.fill('Sales Voucher');
      await page.keyboard.press('Enter');
      await expect(page.getByText(/Sales Voucher/i).first()).toBeVisible({ timeout: 5_000 });

      // 2. Sales Voucher POS Cash Memo toggle + Cash Tendered counter
      const posToggle = page.getByTestId('pos-cash-memo-toggle');
      await expect(posToggle).toBeVisible({ timeout: 5_000 });
      await posToggle.click();
      await expect(page.getByTestId('pos-counter-strip')).toBeVisible({ timeout: 5_000 });
      await expect(page.getByLabel('Cash Tendered')).toBeVisible();
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: /Discard Changes/i }).click();
      await expect(page.getByText('Gateway of LekhaPro')).toBeVisible({ timeout: 5_000 });

      // 3. Banking & BRS -> Auto-Rules tab & add BESCOM narration rule
      await page.keyboard.press('k');
      await expect(page.getByRole('heading', { name: /Banking/i })).toBeVisible({ timeout: 5_000 });
      await page.getByRole('button', { name: /Auto-Rules/i }).click();
      await expect(page.getByLabel('Bank Statement Preset')).toBeVisible({ timeout: 5_000 });
      await page.getByLabel('Rule narration pattern').fill('BESCOM');
      await page.getByRole('button', { name: /Add Rule/i }).click();
      await expect(page.getByText('"BESCOM"').first()).toBeVisible({ timeout: 5_000 });

      // 4. Backup & Restore (Ctrl+B) -> Cloud Auto-Mirror & CA Auditor Pack button
      await page.keyboard.press('Control+b');
      await expect(page.getByText(/Cloud-Synced Folder Auto-Mirror/i)).toBeVisible({ timeout: 5_000 });
      await expect(page.getByTestId('export-auditor-pack-btn')).toBeVisible({ timeout: 5_000 });
    } finally {
      await launch.close();
    }
  });
});
