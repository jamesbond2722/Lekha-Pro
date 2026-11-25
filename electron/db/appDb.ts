/**
 * LekhaPro: the app-level database (app.db) that holds logins.
 * It lives beside the company files, so a login works before any company opens.
 * Rule: Strictly < 300 lines.
 */

import Database from 'better-sqlite3';
import * as path from 'path';
import * as fs from 'fs';
import type { SqliteDatabase } from './types';
import { countUsers } from './queries/userQueries';
import {
  PLACEHOLDER_OWNER,
  endSession,
  getSession,
  startSession
} from '../engine/auth/session';

interface AppMigration {
  version: number;
  file: string;
}

/**
 * app_init.sql is version 1; every later app-level change gets the next number.
 * These files never run against a company file (see migrationRunner.ts, which
 * only picks up names like "020_...").
 */
const APP_MIGRATIONS: AppMigration[] = [
  { version: 1, file: 'app_init.sql' },
  { version: 2, file: 'app_002_auth.sql' }
];

export function openAppDatabaseFile(filePath: string, migrationsDir: string): SqliteDatabase {
  if (!fs.existsSync(migrationsDir)) {
    throw new Error(`App database migrations not found at: ${migrationsDir}`);
  }

  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const db = new Database(filePath, { timeout: 5000 });
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');

  const versionRow = db.prepare('PRAGMA user_version').get() as { user_version: number };
  let version = versionRow?.user_version || 0;

  for (const migration of APP_MIGRATIONS) {
    if (version >= migration.version) continue;
    const filePathSql = path.join(migrationsDir, migration.file);
    if (!fs.existsSync(filePathSql)) {
      throw new Error(`App database migration missing: ${migration.file}`);
    }
    const sql = fs.readFileSync(filePathSql, 'utf8');
    const run = db.transaction(() => {
      db.exec(sql);
      db.exec(`PRAGMA user_version = ${migration.version};`);
    });
    run();
    version = migration.version;
  }

  return db;
}

let activeDb: SqliteDatabase | null = null;

/**
 * Opens (once) the login database inside the user's data folder and makes sure
 * the session state matches the users on disk.
 */
export function getAppDatabase(userDataPath: string, migrationsDir?: string): SqliteDatabase {
  if (activeDb) return activeDb;

  const resolvedMigrations =
    migrationsDir || path.resolve(__dirname, '../migrations');
  activeDb = openAppDatabaseFile(path.join(userDataPath, 'app.db'), resolvedMigrations);
  syncSessionWithUsers(activeDb);
  return activeDb;
}

/**
 * No users yet -> the app may be used as an unprotected local Owner.
 * Users exist -> nobody is signed in until the password is checked.
 */
export function syncSessionWithUsers(db: SqliteDatabase): void {
  const users = countUsers(db);
  const session = getSession();

  if (users === 0) {
    if (!session) startSession(PLACEHOLDER_OWNER);
    return;
  }

  if (!session || session.isPlaceholder) {
    endSession();
  }
}

export function closeAppDatabase(): void {
  if (activeDb) {
    try {
      activeDb.close();
    } catch {
      // already closed
    }
    activeDb = null;
  }
}
