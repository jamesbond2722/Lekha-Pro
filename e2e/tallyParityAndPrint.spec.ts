import { test, expect } from '@playwright/test';
import { launchLekhaApp, dismissOwnerSetup } from './helpers/electronApp';

test.describe('Phases 20-25: Tally Parity, Ergonomics, Safe Display & A4 Tax Invoice E2E', () => {
  test('verifies weekday, sticky totals bar, Display vs Alter, Monthly chart, unclipped footer & A4 Print Preview', async () => {
    const launch = await launchLekhaApp();

    try {
      const { page } = launch;
      await page.setViewportSize({ width: 1280, height: 720 });
      await dismissOwnerSetup(page);

      // 1. Create Company via keyboard with long Tally-style name and verify TopBar displays cleanly
      await expect(page.getByRole('button', { name: /Create New Company/i })).toBeVisible({ timeout: 20_000 });
      await page.keyboard.press('c');
      await page.locator('#wizard-company-name').fill('M.S.AGENCIES - (from 1-Apr-25)');
      await page.getByRole('button', { name: /Next \(Enter\)/i }).click();
      await page.getByPlaceholder('e.g. Ramesh Patel').fill('Shohib');
      await page.getByRole('button', { name: /Create Company/i }).click();

      await expect(page.getByText('Gateway of LekhaPro')).toBeVisible({ timeout: 20_000 });
      await expect(page.getByRole('button', { name: /M\.S\.AGENCIES - \(from 1-Apr-25\)/i })).toBeVisible();

      // 2. Create an 18% GST Stock Item via Masters with opening stock
      await page.keyboard.press('c');
      await page.getByLabel('Filter master types').fill('stock item');
      await page.keyboard.press('Enter');
      const itemNameInput = page.getByPlaceholder(/Lenovo ThinkPad/i);
      await expect(itemNameInput).toBeVisible({ timeout: 5_000 });
      await itemNameInput.fill('15wt MB Panel');
      await page.getByPlaceholder('0', { exact: true }).first().fill('20');
      await page.getByRole('button', { name: /Save Stock Item/i }).click();
      await expect(page.getByText('Gateway of LekhaPro')).toBeVisible({ timeout: 5_000 });

      // 3. Open Sales Voucher (V): switch to Item Invoice, check Weekday badge, select Cash & 15wt MB Panel, verify Pinned Sticky Summary Bar
      await page.keyboard.press('v');
      await expect(page.getByText(/Sales Voucher/i).first()).toBeVisible({ timeout: 5_000 });
      await expect(page.getByTestId('voucher-date-weekday')).toBeVisible();
      await page.getByRole('button', { name: 'Item Invoice' }).click();

      const partyInput = page.locator('#voucher-party-select');
      await partyInput.click();
      await page.getByRole('listbox').getByRole('option', { name: /Cash/i }).first().click();

      await page.getByRole('button', { name: /Add Line/i }).click();
      const itemCell = page.locator('[data-grid-id="voucher_stock_grid"][data-grid-row="0"][data-grid-col="0"]').first();
      await itemCell.click();
      await page.getByRole('listbox').getByRole('option', { name: /15wt MB Panel/i }).first().click();

      const qtyCell = page.locator('input[data-grid-id="voucher_stock_grid"][data-grid-row="0"][data-grid-col="1"]').first();
      await qtyCell.fill('3');
      const rateCell = page.locator('input[data-grid-id="voucher_stock_grid"][data-grid-row="0"][data-grid-col="2"]').first();
      await rateCell.fill('295');

      const stickyBar = page.getByTestId('invoice-sticky-summary-bar');
      await expect(stickyBar).toBeVisible();
      await expect(page.getByTestId('sticky-summary-qty')).toContainText('3.00');
      await expect(page.getByTestId('sticky-summary-taxable')).toContainText('₹885.00');

      // Save voucher and open A4 Tax Invoice Print Preview from saved prompt
      await page.getByRole('button', { name: /Save Voucher/i }).click();
      await expect(page.getByText(/Voucher Posted Successfully!/i)).toBeVisible({ timeout: 10_000 });
      await page.getByRole('button', { name: /Print \/ Share/i }).click();

      // 4. Verify Phase 25 Tax Invoice Print layout + Phase 29 Customize Output (F12) presets
      await expect(page.getByTestId('print-preview-toolbar')).toBeVisible({ timeout: 5_000 });
      await expect(page.getByTestId('invoice-consignee-block')).toBeVisible();
      await expect(page.getByTestId('invoice-buyer-block')).toBeVisible();
      await expect(page.getByTestId('invoice-hsn-summary')).toContainText('Total');
      await expect(page.getByTestId('invoice-tax-words')).toContainText(/Tax Amount \(in words\)/i);
      await expect(page.getByText('This is a Computer Generated Invoice')).toBeVisible();

      // Open Customize Output (F12), switch to Clean Retail Bill & back, then close Customize & Print Preview
      await page.getByTestId('print-customize-btn').click();
      await expect(page.getByTestId('print-config-panel')).toBeVisible();
      await page.getByTestId('print-config-panel').getByRole('button', { name: 'Clean Retail Bill' }).click();
      await expect(page.getByTestId('invoice-consignee-block')).not.toBeVisible();
      await expect(page.getByTestId('invoice-hsn-summary')).not.toBeVisible();
      await page.getByTestId('print-config-panel').getByRole('button', { name: 'Standard GST Invoice' }).click();
      await expect(page.getByTestId('invoice-hsn-summary')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('print-config-panel')).not.toBeVisible();

      await page.keyboard.press('Escape');
      await expect(page.getByTestId('print-preview-toolbar')).not.toBeVisible({ timeout: 5_000 });

      // Close Print Preview (already closed), Saved Prompt, then Voucher tab back to Home
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await expect(page.getByText(/Gateway of LekhaPro|Quick actions/i).first()).toBeVisible({ timeout: 5_000 });

      // 5. Open Day Book: confirm zero viewport clipping of tfoot + WorkspaceFooter and Read-Only Display on Enter
      // Day Book is no longer a sidebar button (Phase 3D). Gateway key D opens it as its own tab.
      await page.keyboard.press('d');
      await expect(page.getByRole('heading', { name: /Day Book/i })).toBeVisible({ timeout: 5_000 });
      const totalFooterBox = await page.locator('tfoot').first().boundingBox();
      expect(totalFooterBox).toBeTruthy();
      expect(totalFooterBox!.y + totalFooterBox!.height).toBeLessThanOrEqual(720);

      // Focus the report grid / table row and open voucher in safe Display mode
      await page.locator('tbody tr').first().click();
      await page.keyboard.press('Enter');
      await expect(page.getByText(/Voucher Display \(Read-Only\)/i)).toBeVisible({ timeout: 5_000 });
      await page.keyboard.press('Escape');

      // Verify Phase 30 Custom Export Studio on Day Book (choose columns/format & close with Esc)
      await page.getByTestId('custom-export-btn').click();
      await expect(page.getByTestId('custom-export-modal')).toBeVisible({ timeout: 5_000 });
      await expect(page.getByRole('button', { name: 'Simple Summary' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('custom-export-modal')).not.toBeVisible();

      await page.keyboard.press('Escape');

      // 6. Ledger Vouchers -> select Cash -> Monthly Summary -> verify Opening Balance + Grand Total + SVG Column Chart
      await page.getByRole('button', { name: 'Ledger Vouchers' }).first().click();
      await expect(page.getByText(/Ledger Vouchers/i).first()).toBeVisible({ timeout: 5_000 });
      const ledgerPicker = page.getByPlaceholder(/Search.*ledger|Select Ledger/i).first();
      if (await ledgerPicker.isVisible()) {
        await ledgerPicker.click();
        await page.getByRole('listbox').getByRole('option', { name: /Cash/i }).first().click();
      }
      await page.getByRole('button', { name: /Monthly Summary/i }).click();
      await expect(page.getByText(/Opening Balance/i).first()).toBeVisible({ timeout: 5_000 });
      await expect(page.getByText(/Grand Total/i).first()).toBeVisible();
      await expect(page.getByText('Monthly Activity Chart')).toBeVisible();
    } finally {
      await launch.close();
    }
  });
});
