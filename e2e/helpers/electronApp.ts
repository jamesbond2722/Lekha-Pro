import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

export interface LaunchedLekhaApp {
  app: ElectronApplication;
  page: Page;
  userDataDir: string;
  close: (removeData?: boolean) => Promise<void>;
}

const ROOT = process.cwd();
export const SCREENS_DIR = path.join(ROOT, 'e2e', 'screens');

export function ensureScreensDir(): void {
  fs.mkdirSync(SCREENS_DIR, { recursive: true });
}

export async function dismissOwnerSetup(page: Page): Promise<void> {
  const skipBtn = page.getByRole('button', { name: /Skip for now/i });
  const welcomeCreateBtn = page.getByRole('button', { name: /Create New Company/i });

  await Promise.race([
    skipBtn.waitFor({ state: 'visible', timeout: 25_000 }),
    welcomeCreateBtn.waitFor({ state: 'visible', timeout: 25_000 })
  ]);

  if (await skipBtn.isVisible()) {
    await skipBtn.click();
  }
}

export async function launchLekhaApp(existingUserDataDir?: string): Promise<LaunchedLekhaApp> {
  const userDataDir =
    existingUserDataDir || fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro-e2e-'));
  fs.mkdirSync(userDataDir, { recursive: true });
  ensureScreensDir();

  const electronExe = path.join(
    ROOT,
    'node_modules',
    'electron',
    'dist',
    process.platform === 'win32' ? 'electron.exe' : 'electron'
  );

  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined && k !== 'ELECTRON_RUN_AS_NODE') {
      env[k] = v;
    }
  }
  env.LEKHA_USER_DATA = userDataDir;
  env.NODE_ENV = 'production';

  const app = await electron.launch({
    executablePath: electronExe,
    args: [path.join(ROOT, 'dist-electron', 'main.cjs')],
    env
  });

  const page = await app.firstWindow();
  await page.waitForLoadState('domcontentloaded');

  const close = async (removeData = true) => {
    try {
      await page.evaluate(() => {
        (window as any).electronAPI?.confirmClose?.();
      });
    } catch {
      // Ignore if renderer already torn down
    }
    try {
      await Promise.race([
        app.close().catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 3_000))
      ]);
      const proc = app.process();
      if (proc && !proc.killed) {
        proc.kill();
      }
    } catch {
      // Ignore already-closed electron window
    }
    if (removeData) {
      try {
        fs.rmSync(userDataDir, { recursive: true, force: true });
      } catch {
        // Ignore transient Windows file lock
      }
    }
  };

  return { app, page, userDataDir, close };
}
