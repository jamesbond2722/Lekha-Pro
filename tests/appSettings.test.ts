import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as path from 'path';
import * as fs from 'fs';
import { openAppDatabaseFile } from '../electron/db/appDb';
import {
  getAllAppSettings,
  getAppSetting,
  setAppSetting
} from '../electron/db/queries/appSettingsQueries';
import { DEFAULT_THEME } from '../src/theme/themeTokens';
import { stepTextSize } from '../src/services/appSettingsService';
import type { SqliteDatabase } from '../electron/db/types';

describe('U1: Theme default, text size steps, and app_settings persistence', () => {
  const tempDir = path.join(process.cwd(), 'temp_test_settings');
  const dbPath = path.join(tempDir, 'app.db');
  const migrationsDir = path.join(process.cwd(), 'electron', 'migrations');
  let db: SqliteDatabase;

  beforeEach(() => {
    if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
    db = openAppDatabaseFile(dbPath, migrationsDir);
  });

  afterEach(() => {
    try {
      db.close();
    } catch {
      // ignore
    }
    if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('uses Ledger Light as the default theme', () => {
    expect(DEFAULT_THEME).toBe('ledger-light');
  });

  it('persists theme and text_size in app_settings inside app.db', () => {
    expect(getAppSetting(db, 'theme')).toBeNull();
    setAppSetting(db, 'theme', 'paper');
    setAppSetting(db, 'text_size', 'large');

    expect(getAppSetting(db, 'theme')).toBe('paper');
    expect(getAllAppSettings(db)).toEqual({
      theme: 'paper',
      text_size: 'large'
    });

    setAppSetting(db, 'theme', 'high-contrast');
    expect(getAppSetting(db, 'theme')).toBe('high-contrast');
  });

  it('steps text size cleanly between small and extraLarge', () => {
    expect(stepTextSize('normal', 1)).toBe('large');
    expect(stepTextSize('large', 1)).toBe('extraLarge');
    expect(stepTextSize('extraLarge', 1)).toBe('extraLarge');
    expect(stepTextSize('normal', -1)).toBe('small');
    expect(stepTextSize('small', -1)).toBe('small');
  });
});
