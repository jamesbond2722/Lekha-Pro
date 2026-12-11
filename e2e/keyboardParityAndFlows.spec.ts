import { test, expect } from '@playwright/test';
import { launchLekhaApp, dismissOwnerSetup } from './helpers/electronApp';

test.describe('Phases 14-19: Live Electron keyboard isolation, Gateway parity & core workflows', () => {
  test('verifies C1-C8, M1-M5, 1280x720 voucher footer, Backspace step-back, Cur Bal & Day Book Space', async () => {
    const launch = await launchLekhaApp();

    try {
      const { page } = launch;
      await page.setViewportSize({ width: 1280, height: 720 });
      await dismissOwnerSetup(page);

      // C8: Start Hub -> I opens Import -> Esc returns cleanly to Start Hub
      await expect(page.getByRole('button', { name: /Create New Company/i })).toBeVisible({ timeout: 20_000 });
      await page.keyboard.press('i');
      await expect(page.getByText('Data Import & Migration Center')).toBeVisible({ timeout: 5_000 });
      await page.keyboard.press('Escape');
      await expect(page.getByRole('button', { name: /Create New Company/i })).toBeVisible({ timeout: 5_000 });

      // Create company cleanly by keyboard
      await page.keyboard.press('c');
      await page.locator('#wizard-company-name').fill('Parity Live Traders');
      await page.getByRole('button', { name: /Next \(Enter\)/i }).click();
      await page.getByPlaceholder('e.g. Ramesh Patel').fill('Patel');
      await page.getByRole('button', { name: /Create Company/i }).click();

      await expect(page.getByText('Gateway of LekhaPro')).toBeVisible({ timeout: 20_000 });

      // M5: V right after creating company opens Sales Voucher, NEVER List of Masters
      await page.keyboard.press('v');
      await expect(page.getByText(/Sales Voucher/i).first()).toBeVisible({ timeout: 5_000 });
      await expect(page.getByText('List of Masters')).not.toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByText('Gateway of LekhaPro')).toBeVisible({ timeout: 5_000 });

      // C1 + C2 + M1 + M4: Gateway letters, single cursor highlight, Chart of Accounts label
      await expect(page.locator('button', { hasText: 'Chart of Accounts' }).first()).toBeVisible();
      const firstSel = page.locator('button[data-selected="true"]');
      await expect(firstSel).toHaveCount(1);
      await expect(firstSel).toContainText('Create Master');
      await page.keyboard.press('ArrowDown');
      await expect(firstSel).toHaveCount(1);
      await expect(firstSel).toContainText('Alter Masters');

      await page.keyboard.press('h');
      await expect(page.getByText(/Chart of Accounts/i).first()).toBeVisible({ timeout: 5_000 });
      await page.keyboard.press('Escape');
      await expect(page.getByText('Gateway of LekhaPro')).toBeVisible({ timeout: 5_000 });

      await page.keyboard.press('l');
      await expect(page.getByText(/Ledger Vouchers/i).first()).toBeVisible({ timeout: 5_000 });
      await page.keyboard.press('Escape');

      await page.keyboard.press('o');
      await expect(page.getByRole('heading', { name: /Bills Outstanding/i })).toBeVisible({ timeout: 5_000 });
      await page.keyboard.press('Escape');

      // C3 + C4: Master chooser Esc + typing 'led' -> Enter opens Create Ledger; Group chooser shows Primary
      await page.keyboard.press('c');
      await expect(page.getByText('List of Masters', { exact: true })).toBeVisible({ timeout: 5_000 });
      await page.keyboard.press('Escape');
      await expect(page.getByText('List of Masters', { exact: true })).not.toBeVisible({ timeout: 5_000 });

      await page.keyboard.press('c');
      await expect(page.getByLabel('Filter master types')).toBeFocused();
      await page.keyboard.type('led');
      await page.keyboard.press('Enter');
      await expect(page.getByText('Accounting Master Creation')).toBeVisible({ timeout: 5_000 });
      await page.keyboard.press('Escape');
      await expect(page.getByText('List of Masters', { exact: true })).toBeVisible({ timeout: 5_000 });
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Enter');
      await expect(page.getByText(/Primary/i).first()).toBeVisible({ timeout: 5_000 });
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');

      // C6 + C7: Open modal blocks background F2 / F3 / Ctrl+F2 and Esc lands safely on Home
      await page.keyboard.press('Control+q');
      await expect(page.getByText('Quit LekhaPro?')).toBeVisible({ timeout: 5_000 });
      await page.keyboard.press('F2');
      await page.keyboard.press('F3');
      await page.keyboard.press('Control+F2');
      await expect(page.locator('[data-modal-root="true"]')).toHaveCount(1);
      await expect(page.getByText(/CHANGE VOUCHER DATE/i)).not.toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByText('Quit LekhaPro?')).not.toBeVisible({ timeout: 5_000 });
      await expect(page.getByText('Gateway of LekhaPro')).toBeVisible();

      // M3: Trial Balance F12 clamps at Done without wrapping to top
      await page.keyboard.press('t');
      await expect(page.getByRole('heading', { name: /Trial Balance/i })).toBeVisible({ timeout: 5_000 });
      await page.keyboard.press('F12');
      const doneBtn = page.getByRole('button', { name: /Done \(Esc/i });
      await expect(doneBtn).toBeVisible({ timeout: 5_000 });
      await expect(page.getByRole('radiogroup', { name: 'Presentation Format' })).toBeFocused({ timeout: 2_000 });
      for (let i = 0; i < 12; i += 1) {
        await page.keyboard.press('ArrowDown');
      }
      await expect(doneBtn).toBeFocused();
      await page.keyboard.press('ArrowDown');
      await expect(doneBtn).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(doneBtn).not.toBeVisible({ timeout: 5_000 });
      await page.keyboard.press('Escape');

      // M2: Ratio & Cash Flow activates only the focused list so ArrowDown never moves multiple lists
      await page.keyboard.press('i');
      await expect(page.locator('[data-keyboard-list="true"]')).toHaveCount(1, { timeout: 5_000 });
      await page.keyboard.press('ArrowDown');
      await expect(page.getByText(/Cash Flow|Monthly Cash Flow/i).first()).toBeVisible();
      await page.keyboard.press('Escape');

      // Phase 19 live check: Voucher footer pinned at 1280x720, Cur Bal, Backspace chain, ArrowDown safety & post
      await page.keyboard.press('F5');
      await expect(page.getByText(/Payment Voucher/i).first()).toBeVisible({ timeout: 5_000 });
      await expect(page.getByTestId('simple-entry-grid')).toBeVisible({ timeout: 5_000 });
      // Toggle Ctrl+H from Simple Entry to Double Entry (Dr/Cr) table to verify full Dr/Cr Backspace chain
      await page.keyboard.press('Control+h');
      const saveBtn = page.getByRole('button', { name: /Save Voucher/i });
      const saveBox = await saveBtn.boundingBox();
      expect(saveBox).toBeTruthy();
      expect(saveBox!.y + saveBox!.height).toBeLessThanOrEqual(720);

      // Verify full Tally-style Backspace chain across rows & header, and multi-word search + mouse click advance
      const drLedger = page.locator('[data-grid-id="voucher_ledger_grid"][data-grid-row="0"][data-grid-col="1"]').first();
      await drLedger.click();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      const drAmt = page.locator('input[data-grid-id="voucher_ledger_grid"][data-grid-row="0"][data-grid-col="2"]').first();
      await expect(drAmt).toBeFocused();
      await drAmt.fill('250');
      await page.keyboard.press('ArrowDown');
      await expect(drAmt).toHaveValue('250'); // Never decrement amount via ArrowDown

      // Step back: clear amount -> Backspace -> Ledger -> Backspace -> By/To -> Backspace -> Ref
      await drAmt.fill('');
      await page.keyboard.press('Backspace');
      await expect(drLedger).toBeFocused();
      await page.keyboard.press('Backspace');
      const drSideBtn = page.locator('[data-grid-id="voucher_ledger_grid"][data-grid-row="0"][data-grid-col="0"]').first();
      await expect(drSideBtn).toBeFocused();
      await page.keyboard.press('Backspace');
      await expect(page.locator('#voucher-ref-input')).toBeFocused();

      // Advance back down & test multi-word SearchableSelect + mouse pick + Enter
      await drLedger.click();
      await expect(page.getByText(/Cur Bal/i).first()).toBeVisible();
      await page.keyboard.press('Enter');
      await expect(drAmt).toBeFocused();
      await drAmt.fill('250');

      const crLedger = page.locator('[data-grid-id="voucher_ledger_grid"][data-grid-row="1"][data-grid-col="1"]').first();
      await crLedger.click();
      await page.keyboard.type('cash hand');
      await page.getByRole('listbox').getByRole('option', { name: /Cash/i }).first().click();
      await expect(crLedger).toBeFocused();
      await page.keyboard.press('Enter');
      const crAmt = page.locator('input[data-grid-id="voucher_ledger_grid"][data-grid-row="1"][data-grid-col="2"]').first();
      await expect(crAmt).toBeFocused();
      await crAmt.fill('250');

      await saveBtn.click();
      await page.getByRole('button', { name: /Proceed & Post Anyway/i }).click();
      await expect(page.getByText(/Voucher Posted Successfully!/i)).toBeVisible({ timeout: 10_000 });
      await page.keyboard.press('Escape');
      await expect(page.getByText(/Voucher Posted Successfully!/i)).not.toBeVisible({ timeout: 5_000 });
      await expect(page.getByText('Gateway of LekhaPro')).toBeVisible({ timeout: 5_000 });

      // Day Book Space row-marking & min resize check (1120x700)
      await page.setViewportSize({ width: 1120, height: 700 });
      await page.keyboard.press('d');
      await expect(page.getByRole('heading', { name: /Day Book/i })).toBeVisible({ timeout: 5_000 });
      await page.keyboard.press('Space');
      await expect(page.getByText('✓').first()).toBeVisible({ timeout: 5_000 });
    } finally {
      await launch.close();
    }
  });
});
