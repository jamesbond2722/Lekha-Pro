import * as path from 'path';
import { seedCompanyDatabase } from '../../db/queries/companySeeder';
import { openCompanyDatabase, getCompanyDb } from '../../db/dbManager';
import { getAssetPath } from '../../db/assetPaths';
import { postSampleVouchers } from './sampleVoucherGenerator';

let electronApp: any = null;
try {
  electronApp = require('electron').app;
} catch {
  // Pure Node / Vitest
}

export function buildSampleCompany(customPath?: string): { success: boolean; filePath: string; error?: string } {
  try {
    const userData = electronApp ? electronApp.getPath('userData') : process.cwd();
    const targetPath = customPath || path.join(userData, 'companies', 'Demo_Traders.lekha');
    const templatesDir = getAssetPath('templates');
    const migrationsDir = getAssetPath('migrations');

    // 1. Seed base company with 28 ICAI groups
    seedCompanyDatabase({
      companyName: 'Demo Traders',
      entityType: 'PROPRIETORSHIP',
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_IV',
      gstScheme: 'REGULAR',
      proprietorName: 'Rajesh Sharma',
      financialYearStart: '2026-04-01',
      financialYearEnd: '2027-03-31',
      booksBeginningFrom: '2026-04-01',
      state: 'Maharashtra',
      stateCode: '27',
      gstin: '27AABCU9603R1ZM',
      panNumber: 'AABCU9603R',
      filePath: targetPath,
      templatesDir,
      migrationsDir,
    });

    // 2. Open DB
    openCompanyDatabase(targetPath, migrationsDir);
    const db = getCompanyDb();

    // 3. Insert ledgers
    seedSampleLedgers(db);

    // 4. Post 50 realistic vouchers
    postSampleVouchers(db);

    return { success: true, filePath: targetPath };
  } catch (err: any) {
    return { success: false, filePath: '', error: err.message || String(err) };
  }
}

function getGroupId(db: any, nameLike: string): string {
  const row = db.prepare('SELECT id FROM account_groups WHERE name LIKE ? COLLATE NOCASE').get(`%${nameLike}%`) as any;
  return row ? row.id : 'grp_current_assets';
}

function seedSampleLedgers(db: any): void {
  const insertLedger = db.prepare(`
    INSERT OR IGNORE INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_active)
    VALUES (?, ?, ?, ?, ?, 1)
  `);

  const bankGrp = getGroupId(db, 'Bank Accounts');
  const cashGrp = getGroupId(db, 'Cash');
  const salesGrp = getGroupId(db, 'Sales');
  const purchGrp = getGroupId(db, 'Purchase');
  const dutiesGrp = getGroupId(db, 'Duties');
  const debtorGrp = getGroupId(db, 'Debtors');
  const creditorGrp = getGroupId(db, 'Creditors');
  const expGrp = getGroupId(db, 'Indirect Expenses');
  const capGrp = getGroupId(db, 'Capital');

  // Capital & Opening Balances (Opening Dr == Opening Cr = Rs 5,50,000)
  insertLedger.run('led-capital', "Owner's Capital A/c", capGrp, 55000000, 'Cr');
  insertLedger.run('led-bank-hdfc', 'HDFC Bank A/c', bankGrp, 50000000, 'Dr'); // ₹5,00,000 opening
  insertLedger.run('led-cash', 'Cash in Hand', cashGrp, 5000000, 'Dr'); // ₹50,000 opening
  insertLedger.run('led-sales-local', 'Sales - Intra State (18%)', salesGrp, 0, 'Cr');
  insertLedger.run('led-sales-inter', 'Sales - Inter State (18%)', salesGrp, 0, 'Cr');
  insertLedger.run('led-purch-local', 'Purchases - Intra State (18%)', purchGrp, 0, 'Dr');
  insertLedger.run('led-cgst-out', 'Output CGST 9%', dutiesGrp, 0, 'Cr');
  insertLedger.run('led-sgst-out', 'Output SGST 9%', dutiesGrp, 0, 'Cr');
  insertLedger.run('led-igst-out', 'Output IGST 18%', dutiesGrp, 0, 'Cr');
  insertLedger.run('led-cgst-in', 'Input CGST 9%', dutiesGrp, 0, 'Dr');
  insertLedger.run('led-sgst-in', 'Input SGST 9%', dutiesGrp, 0, 'Dr');

  insertLedger.run('led-cust-rajesh', 'Rajesh Enterprises', debtorGrp, 0, 'Dr');
  insertLedger.run('led-cust-pooja', 'Pooja Mart', debtorGrp, 0, 'Dr');
  insertLedger.run('led-cust-gujarat', 'Gujarat Traders', debtorGrp, 0, 'Dr');
  insertLedger.run('led-supp-national', 'National Hardware Ltd', creditorGrp, 0, 'Cr');
  insertLedger.run('led-supp-bharat', 'Bharat Suppliers', creditorGrp, 0, 'Cr');

  insertLedger.run('led-exp-rent', 'Office Rent A/c', expGrp, 0, 'Dr');
  insertLedger.run('led-exp-electric', 'Electricity Charges', expGrp, 0, 'Dr');
  insertLedger.run('led-exp-salary', 'Staff Salaries', expGrp, 0, 'Dr');
  insertLedger.run('led-exp-courier', 'Courier & Postage', expGrp, 0, 'Dr');
  insertLedger.run('led-exp-bank', 'Bank Charges', expGrp, 0, 'Dr');
}
