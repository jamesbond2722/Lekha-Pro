import { test, expect } from '@playwright/test';
import * as path from 'path';
import { launchLekhaApp, dismissOwnerSetup, SCREENS_DIR } from './helpers/electronApp';
import { THEME_LABELS, THEME_ORDER } from '../src/theme/themeTokens';

test.describe('Phase B1 & U9: Desktop end-to-end flow and theme screenshots', () => {
  test('launches, creates a company by keyboard, switches themes, and opens Day Book & Sales', async () => {
    const firstLaunch = await launchLekhaApp();
    const { userDataDir } = firstLaunch;

    try {
      const { page } = firstLaunch;

      // 1. Unified Company Start Hub launches after optional first-run Owner setup.
      await dismissOwnerSetup(page);
      await expect(page.getByRole('button', { name: /Create New Company/i })).toBeVisible({ timeout: 20_000 });
      await expect(page.getByText(/Default Companies Folder/i)).toBeVisible();
      await page.screenshot({ path: path.join(SCREENS_DIR, '01-welcome.png') });

      // 2. Keyboard shortcut C opens the fast 2-step New Company wizard.
      await page.keyboard.press('c');
      await expect(page.getByText(/New Company Setup Wizard/i)).toBeVisible({ timeout: 10_000 });

      // Verify C1 typing guard & live .lekha file path preview on Step 1.
      const nameInput = page.locator('#wizard-company-name');
      await expect(nameInput).toBeVisible();
      await nameInput.fill('');
      await nameInput.type('Computers & Cloud Services Pvt Ltd');
      await expect(nameInput).toHaveValue('Computers & Cloud Services Pvt Ltd');
      await expect(page.getByText(/Computers_Cloud_Services_Pvt_Ltd\.lekha/i)).toBeVisible();

      await page.screenshot({ path: path.join(SCREENS_DIR, '02-wizard-basics.png') });

      // Step 1 -> Step 2 (Tax, People & Create)
      await page.getByRole('button', { name: /Next \(Enter\)/i }).click();
      const propInput = page.getByPlaceholder('e.g. Ramesh Patel');
      await expect(propInput).toBeVisible();
      await propInput.fill('Ramesh Patel');

      await page.getByRole('button', { name: /Create Company/i }).click();

      // 4. Home screen renders in default Ledger Light theme on Gateway of LekhaPro.
      await expect(page.getByText('Computers & Cloud Services Pvt Ltd').first()).toBeVisible({
        timeout: 20_000
      });
      await expect(page.getByText('Gateway of LekhaPro')).toBeVisible();
      await expect(page.getByText('Create Master')).toBeVisible();

      const initialTheme = await page.evaluate(() => document.documentElement.dataset.theme);
      expect(initialTheme).toBe('ledger-light');
      await page.screenshot({ path: path.join(SCREENS_DIR, '03-home-ledger-light.png') });

      // 5. Switch through all 5 themes via Tools > Theme and text size and capture screenshots.
      for (const themeId of THEME_ORDER) {
        if (themeId === 'ledger-light') continue;
        await page.keyboard.press('Alt+t');
        await page.getByRole('menuitem', { name: /Theme and text size/i }).click();
        await expect(page.getByRole('heading', { name: /Settings & Preferences/i })).toBeVisible({ timeout: 5_000 });
        await page.getByRole('button', { name: new RegExp(`^${THEME_LABELS[themeId]}\\b`, 'i') }).click();
        await page.keyboard.press('Escape');

        const applied = await page.evaluate(() => document.documentElement.dataset.theme);
        expect(applied).toBe(themeId);
        await page.screenshot({ path: path.join(SCREENS_DIR, `04-home-${themeId}.png`) });
      }

      // Leave theme on 'paper' to verify persistence across restart.
      await page.keyboard.press('Alt+t');
      await page.getByRole('menuitem', { name: /Theme and text size/i }).click();
      await expect(page.getByRole('heading', { name: /Settings & Preferences/i })).toBeVisible({ timeout: 5_000 });
      await page.getByRole('button', { name: /Paper Warm cream/i }).click();
      await page.keyboard.press('Escape');

      // 6. Open Sales voucher via F8 and verify it renders.
      await page.keyboard.press('F8');
      await expect(page.getByText(/Sales/i).first()).toBeVisible({ timeout: 10_000 });
      await page.screenshot({ path: path.join(SCREENS_DIR, '05-sales-voucher.png') });

      // 7. Open Day Book via Go To (Alt+G) -> Day Book.
      await page.keyboard.press('Alt+g');
      const gotoSearch = page.getByPlaceholder(/Search screens|Go To/i).first();
      await expect(gotoSearch).toBeVisible({ timeout: 5_000 });
      await gotoSearch.fill('Day Book');
      await page.keyboard.press('Enter');
      await expect(page.getByText('Day Book').first()).toBeVisible({ timeout: 10_000 });
      await page.screenshot({ path: path.join(SCREENS_DIR, '06-daybook.png') });

      // 7b. Verify Escape-everywhere: Day Book -> Sales Voucher -> Home -> Esc stays on Home; Ctrl+Q opens Quit prompt.
      await page.keyboard.press('Escape');
      await expect(page.getByText('Sales Voucher').first()).toBeVisible({ timeout: 5_000 });
      await page.keyboard.press('Escape');
      await expect(page.getByText('Gateway of LekhaPro')).toBeVisible({ timeout: 5_000 });
      await page.keyboard.press('Escape');
      await expect(page.getByText('Quit LekhaPro?')).not.toBeVisible({ timeout: 2_000 });
      await page.keyboard.press('Control+q');
      await expect(page.getByText('Quit LekhaPro?')).toBeVisible({ timeout: 5_000 });
      const stayBtn = page.getByRole('button', { name: /No, Stay/i });
      const quitBtn = page.getByRole('button', { name: /Yes, Quit/i });
      await expect(stayBtn).toBeFocused();
      await page.keyboard.press('ArrowRight');
      await expect(quitBtn).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(page.getByText('Quit LekhaPro?')).not.toBeVisible({ timeout: 5_000 });

      await firstLaunch.close(false);

      // 8. Relaunch with the same userDataDir and confirm 'paper' theme persisted.
      const secondLaunch = await launchLekhaApp(userDataDir);
      try {
        const page2 = secondLaunch.page;
        await expect(page2.getByText('Computers & Cloud Services Pvt Ltd').first()).toBeVisible({
          timeout: 20_000
        });
        await page2.waitForFunction(() => document.documentElement.dataset.theme === 'paper', {
          timeout: 10_000
        });

        // 9. N1: Press F3, verify Companies modal, Close Company -> Welcome -> Reopen from Recents.
        await page2.keyboard.press('F3');
        await expect(page2.getByText(/All Companies \(1\)/i)).toBeVisible({ timeout: 5_000 });
        await page2.getByRole('button', { name: /Close Company/i }).click();
        await expect(page2.getByText('Welcome to LekhaPro')).toBeVisible({ timeout: 10_000 });
        await expect(page2.getByText(/Your Companies on This Computer \(1\)/i)).toBeVisible();
        await page2.getByRole('button', { name: 'Open', exact: true }).click();
        await expect(page2.getByText('Computers & Cloud Services Pvt Ltd').first()).toBeVisible({
          timeout: 15_000
        });

        // 10. N2: Open F2 Date modal, type '05-06' shortcut, Apply -> top chip updates to 05-06-2026.
        await page2.keyboard.press('F2');
        const dateBox = page2.getByLabel('Working Date');
        await expect(dateBox).toBeVisible({ timeout: 5_000 });
        await dateBox.fill('05-06');
        await page2.getByRole('button', { name: /Apply Date/i }).click();
        await expect(page2.getByText(/As on 05-06-2026/i)).toBeVisible({ timeout: 5_000 });

        // 11. N3: StatusBar is visible and F1 Help modal opens, filters, and closes on Esc.
        await expect(page2.getByText('Offline SQLite')).toBeVisible({ timeout: 5_000 });
        await page2.keyboard.press('F1');
        const helpFilter = page2.getByLabel('Filter keyboard shortcuts');
        await expect(helpFilter).toBeVisible({ timeout: 5_000 });
        await helpFilter.fill('F8');
        await expect(page2.getByText(/Tax Invoice with Stock Items/i).first()).toBeVisible();
        await page2.keyboard.press('Escape');
        await expect(helpFilter).not.toBeVisible({ timeout: 5_000 });

        // 12. D4/D5 & E3: Open Trial Balance -> Receivables Ageing -> Backup Now (.lekhabak) -> Esc home.
        await page2.keyboard.press('Alt+g');
        const goto2 = page2.getByPlaceholder(/Search screens|Go To/i).first();
        await expect(goto2).toBeVisible({ timeout: 5_000 });
        await goto2.fill('Trial Balance');
        await page2.keyboard.press('Enter');
        await expect(page2.getByRole('button', { name: 'Bills & Ageing' })).toBeVisible({ timeout: 10_000 });
        await page2.getByRole('button', { name: 'Bills & Ageing' }).click();
        await expect(page2.getByText(/Bills Outstanding/i).first()).toBeVisible({ timeout: 10_000 });

        await page2.keyboard.press('Control+b');
        await expect(page2.getByRole('button', { name: /Backup Now/i })).toBeVisible({ timeout: 10_000 });
        await page2.getByRole('button', { name: /Backup Now/i }).click();
        await expect(page2.getByText(/SHA-256 OK/i).first()).toBeVisible({ timeout: 15_000 });
        await page2.keyboard.press('Escape');
        await expect(page2.getByText(/Bills Outstanding/i).first()).toBeVisible({ timeout: 5_000 });
        await page2.keyboard.press('Escape');
        await expect(page2.getByRole('heading', { name: /Trial Balance/i })).toBeVisible({ timeout: 5_000 });
        await page2.keyboard.press('Escape');
        await expect(page2.getByText('Gateway of LekhaPro')).toBeVisible({ timeout: 5_000 });

        // 13. D3/D5 & Auto-Narration: Pass a real Simple Payment voucher, verify suggested narration with ₹500.00, post & check.
        await page2.keyboard.press('F5');
        await expect(page2.getByText(/Payment Voucher/i).first()).toBeVisible({ timeout: 10_000 });
        await expect(page2.getByTestId('simple-entry-grid')).toBeVisible({ timeout: 10_000 });
        await page2.locator('#voucher-simple-account').click();
        await page2.keyboard.type('Cash');
        await page2.keyboard.press('Enter');
        await page2.locator('#voucher-simple-line-0').click();
        await page2.keyboard.press('ArrowDown');
        await page2.keyboard.press('Enter');
        await page2.locator('#voucher-simple-amt-0').fill('500');
        const narrationBox = page2.getByPlaceholder(/Being payment made/i);
        await expect(narrationBox).toHaveValue(/₹500\.00/i);
        await page2.getByRole('button', { name: /Save Voucher/i }).click();
        await expect(page2.getByText(/Negative Cash Balance/i)).toBeVisible({ timeout: 5_000 });
        await page2.getByRole('button', { name: /Proceed & Post Anyway/i }).click();
        await expect(page2.getByText(/Voucher Posted Successfully!/i)).toBeVisible({ timeout: 10_000 });
        await page2.keyboard.press('Escape');
      } finally {
        await secondLaunch.close(true);
      }
    } catch (err) {
      await firstLaunch.close(true);
      throw err;
    }
  });
});
