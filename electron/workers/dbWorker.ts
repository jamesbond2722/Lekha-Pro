/**
 * LekhaPro: Background Database & Reports Worker
 * Runs on a background thread off the UI/main thread.
 * Rule: Strictly < 300 lines.
 */

import { parentPort } from 'worker_threads';
import Database from 'better-sqlite3';
import { runMigrations } from '../db/migrationRunner';
import { executeNamedQuery } from '../db/queries';
import {
  generateDayBookReport,
  generateTrialBalanceReport,
  generateProfitAndLossReport,
  generateBalanceSheetReport,
  generateStockSummaryReport,
  generateGstSummaryReport,
  generateIcaiBalanceSheetReport,
  generateIcaiProfitAndLossReport,
  generateCapitalAccountsNoteReport
} from '../engine/reports';
import { postVoucher } from '../engine/postVoucher';
import { cancelVoucher } from '../engine/cancelVoucher';
import type { SqliteDatabase } from '../db/types';

let db: SqliteDatabase | null = null;
let currentPath: string | null = null;

if (parentPort) {
  parentPort.on('message', async (msg: { id: string; action: string; payload: any }) => {
    const { id, action, payload } = msg;
    try {
      let result: any = null;

      switch (action) {
        case 'open': {
          if (db && currentPath === payload.filePath) {
            result = { success: true, filePath: currentPath };
            break;
          }
          if (db) {
            db.close();
            db = null;
          }
          db = new Database(payload.filePath, { timeout: 5000 });
          db.pragma('journal_mode = WAL');
          db.pragma('foreign_keys = ON');
          db.pragma('synchronous = NORMAL');
          db.pragma('busy_timeout = 5000');
          db.pragma('temp_store = MEMORY');
          db.pragma('cache_size = -64000');

          runMigrations(db, payload.filePath, payload.migrationsDir);
          currentPath = payload.filePath;
          result = { success: true, filePath: currentPath };
          break;
        }

        case 'close': {
          if (db) {
            db.close();
            db = null;
            currentPath = null;
          }
          result = { success: true };
          break;
        }

        case 'query': {
          if (!db) throw new Error('Worker: No database open.');
          result = executeNamedQuery(db, payload.queryName, payload.params);
          break;
        }

        case 'report:dayBook': {
          if (!db) throw new Error('Worker: No database open.');
          result = generateDayBookReport(db, payload);
          break;
        }

        case 'report:trialBalance': {
          if (!db) throw new Error('Worker: No database open.');
          result = generateTrialBalanceReport(db, payload);
          break;
        }

        case 'report:pnl': {
          if (!db) throw new Error('Worker: No database open.');
          result = generateProfitAndLossReport(db, payload);
          break;
        }

        case 'report:balanceSheet': {
          if (!db) throw new Error('Worker: No database open.');
          result = generateBalanceSheetReport(db, payload);
          break;
        }

        case 'report:stockSummary': {
          if (!db) throw new Error('Worker: No database open.');
          result = generateStockSummaryReport(db, payload);
          break;
        }

        case 'report:gstSummary': {
          if (!db) throw new Error('Worker: No database open.');
          result = generateGstSummaryReport(db, payload);
          break;
        }

        case 'report:icaiBalanceSheet': {
          if (!db) throw new Error('Worker: No database open.');
          result = generateIcaiBalanceSheetReport(db, payload);
          break;
        }

        case 'report:icaiPnl': {
          if (!db) throw new Error('Worker: No database open.');
          result = generateIcaiProfitAndLossReport(db, payload);
          break;
        }

        case 'report:capitalNote': {
          if (!db) throw new Error('Worker: No database open.');
          result = generateCapitalAccountsNoteReport(db, payload);
          break;
        }

        case 'postVoucher': {
          if (!db) throw new Error('Worker: No database open.');
          result = postVoucher(db, payload);
          break;
        }

        case 'cancelVoucher': {
          if (!db) throw new Error('Worker: No database open.');
          result = cancelVoucher(db, payload.voucherId, payload.reason, payload.performedBy, payload.overridePassword);
          break;
        }

        default:
          throw new Error(`Worker: Unknown action "${action}".`);
      }

      parentPort?.postMessage({ id, success: true, data: result });
    } catch (err: any) {
      parentPort?.postMessage({ id, success: false, error: err?.message || String(err) });
    }
  });
}
