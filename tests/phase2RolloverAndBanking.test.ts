import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { runMigrations } from '../electron/db/migrationRunner';
import { insertStockItemQuery } from '../electron/db/queries/stockQueries';
import { postVoucher } from '../electron/engine/postVoucher';
import { executeYearEndClosing } from '../electron/engine/yearEndClosing';
import { splitCompanyDatabase } from '../electron/engine/splitCompanyEngine';
import { executeChequeBounceTransaction } from '../electron/engine/banking/chequeBounceHelper';
import { updateChequeStatus, issueCheque } from '../electron/engine/banking/chequeEngine';
import { createOrUpdateBom, executeManufacturingJournal } from '../electron/engine/inventory/bomManufacturingEngine';
import { setBooksLockDate } from '../electron/engine/lockDates';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'electron/migrations');

function seedMinimalCompany(db: Database.Database) {
  db.prepare(`
    INSERT OR IGNORE INTO settings (id, company_name, state, state_code, financial_year_start, financial_year_end, books_beginning_from, base_currency_symbol)
    VALUES ('current', 'Test Co', 'Karnataka', '29', '2024-04-01', '2025-03-31', '2024-04-01', '₹')
  `).run();
  db.prepare(`INSERT OR IGNORE INTO units (id, name, symbol, formal_name, decimal_places) VALUES ('unit_pcs', 'Pieces', 'Pcs', 'PIECES', 0)`).run();
  db.prepare(`INSERT OR IGNORE INTO godowns (id, name, is_default) VALUES ('godown_main', 'Main Godown', 1)`).run();
  const groups = [
    ['grp_cap', 'Capital Account', null, 'Liability', 0],
    ['grp_debt', 'Sundry Debtors', null, 'Asset', 0],
    ['grp_cred', 'Sundry Creditors', null, 'Liability', 0],
    ['grp_bank', 'Bank Accounts', null, 'Asset', 0],
    ['grp_cash', 'Cash-in-Hand', null, 'Asset', 0],
    ['grp_sales', 'Sales Accounts', null, 'Income', 1],
    ['grp_pur', 'Purchase Accounts', null, 'Expense', 1]
  ] as const;
  for (const g of groups) {
    db.prepare(`INSERT OR IGNORE INTO account_groups (id, name, parent_group_id, nature, affects_gross_profit, is_default) VALUES (?, ?, ?, ?, ?, 1)`).run(...g);
  }
  const ledgers = [
    ['led_cap', 'Capital', 'grp_cap', 0, 'Cr', 0],
    ['led_cust', 'Alpha Traders', 'grp_debt', 0, 'Dr', 0],
    ['led_supp', 'Omega Suppliers', 'grp_cred', 0, 'Cr', 0],
    ['led_banka', 'Banka Traders', 'grp_debt', 0, 'Dr', 0],
    ['led_bank', 'HDFC Bank', 'grp_bank', 0, 'Dr', 1],
    ['led_cash', 'Cash', 'grp_cash', 0, 'Dr', 1],
    ['led_sales', 'Sales', 'grp_sales', 0, 'Cr', 0],
    ['led_pur', 'Purchases', 'grp_pur', 0, 'Dr', 0]
  ] as const;
  for (const l of ledgers) {
    db.prepare(`INSERT OR IGNORE INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_bank_or_cash, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)`).run(...l);
  }
}

describe('Phase 2B: Year-End Closing Year 2+, Cheque Bounce, BOM & Split Company', () => {
  let db: Database.Database;
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekha-p2b-'));
    db = new Database(':memory:');
    runMigrations(db, ':memory:', MIGRATIONS_DIR);
    seedMinimalCompany(db);
  });

  afterEach(() => {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('closes Year 1 with Trading Stock Profit & rolls Year 2 -> Year 3 using ledger_fy_opening & stock_fy_opening', () => {
    insertStockItemQuery(db, {
      id: 'item_a',
      name: 'Stock A',
      unit_id: 'unit_pcs',
      hsn_code: '8471',
      standard_purchase_rate_paise: 10000,
      valuation_method: 'FIFO'
    });
    postVoucher(db, {
      voucherTypeId: 'vtype_receipt',
      voucherType: 'Receipt',
      date: '2024-04-05',
      entries: [
        { ledgerId: 'led_cash', type: 'Dr', amountPaise: 500000 },
        { ledgerId: 'led_cap', type: 'Cr', amountPaise: 500000 }
      ]
    });
    postVoucher(db, {
      voucherTypeId: 'vtype_purchase',
      voucherType: 'Purchase',
      date: '2024-05-01',
      partyLedgerId: 'led_supp',
      entries: [
        { ledgerId: 'led_pur', type: 'Dr', amountPaise: 200000 },
        { ledgerId: 'led_supp', type: 'Cr', amountPaise: 200000 }
      ],
      stockMovements: [
        { itemId: 'item_a', godownId: 'godown_main', movementType: 'IN', qtyMilli: 20000, ratePaise: 10000, amountPaise: 200000 }
      ]
    });
    postVoucher(db, {
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      date: '2024-06-01',
      partyLedgerId: 'led_cust',
      entries: [
        { ledgerId: 'led_cust', type: 'Dr', amountPaise: 75000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 75000 }
      ],
      stockMovements: [
        { itemId: 'item_a', godownId: 'godown_main', movementType: 'OUT', qtyMilli: 5000, ratePaise: 15000, amountPaise: 75000 }
      ]
    });

    executeYearEndClosing(db, {
      currentFyId: 'fy_2024_25',
      nextFyId: 'fy_2025_26',
      nextFyLabel: 'FY 2025-26',
      nextFyStartDate: '2025-04-01',
      nextFyEndDate: '2026-03-31',
      capitalLedgerId: 'led_cap'
    });

    const capY2 = db.prepare(`SELECT amount_paise FROM ledger_fy_opening WHERE ledger_id = 'led_cap' AND fy_id = 'fy_2025_26'`).get() as any;
    expect(capY2.amount_paise).toBe(525000);

    const stockY2 = db.prepare(`SELECT qty_milli, value_paise FROM stock_fy_opening WHERE item_id = 'item_a' AND fy_id = 'fy_2025_26'`).get() as any;
    expect(stockY2.qty_milli).toBe(15000);
    expect(stockY2.value_paise).toBe(150000);

    postVoucher(db, {
      voucherTypeId: 'vtype_receipt',
      voucherType: 'Receipt',
      date: '2025-05-01',
      entries: [
        { ledgerId: 'led_cash', type: 'Dr', amountPaise: 50000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 50000 }
      ]
    });

    executeYearEndClosing(db, {
      currentFyId: 'fy_2025_26',
      nextFyId: 'fy_2026_27',
      nextFyLabel: 'FY 2026-27',
      nextFyStartDate: '2026-04-01',
      nextFyEndDate: '2027-03-31',
      capitalLedgerId: 'led_cap'
    });

    const capY3 = db.prepare(`SELECT amount_paise FROM ledger_fy_opening WHERE ledger_id = 'led_cap' AND fy_id = 'fy_2026_27'`).get() as any;
    expect(capY3.amount_paise).toBe(575000);
  });

  it('fixes cheque bounce bill reopening, PDC Bank group check, BOM lock/numbering & Split Company tables', () => {
    const nonBankPay = postVoucher(db, {
      voucherTypeId: 'vtype_payment',
      voucherType: 'Payment',
      date: '2024-06-05',
      chequeNo: '998877',
      entries: [
        { ledgerId: 'led_banka', type: 'Dr', amountPaise: 10000 },
        { ledgerId: 'led_cash', type: 'Cr', amountPaise: 10000 }
      ]
    });
    expect(nonBankPay.success).toBe(true);
    expect((db.prepare(`SELECT COUNT(*) AS c FROM cheque_register WHERE cheque_no = '998877'`).get() as any).c).toBe(0);

    const rcpt = postVoucher(db, {
      voucherTypeId: 'vtype_receipt',
      voucherType: 'Receipt',
      date: '2024-06-06',
      partyLedgerId: 'led_cust',
      chequeNo: '445566',
      entries: [
        { ledgerId: 'led_bank', type: 'Dr', amountPaise: 50000 },
        { ledgerId: 'led_cust', type: 'Cr', amountPaise: 50000 }
      ],
      billReferences: [
        { ledgerId: 'led_cust', refType: 'AgstRef', refName: 'INV-100', amountPaise: 50000, type: 'Cr' }
      ]
    });
    const chq = issueCheque(db, {
      bankLedgerId: 'led_bank',
      chequeNo: '445566',
      voucherId: rcpt.voucherId,
      date: '2024-06-06',
      payee: 'Alpha Traders',
      amountPaise: 50000
    });
    const bounceRes = executeChequeBounceTransaction(
      db,
      { chequeRegisterId: chq.id, bounceReason: 'Insufficient Funds', autoReverseVoucher: true, bounceDate: '2024-06-08' },
      updateChequeStatus
    );
    const reopenedRefs = db.prepare(`SELECT ref_type, ref_name FROM bill_references WHERE voucher_id = ?`).all(bounceRes.reversalVoucherId) as any[];
    expect(reopenedRefs.length).toBe(1);
    expect(reopenedRefs[0].ref_type).toBe('NewRef');
    expect(reopenedRefs[0].ref_name).toContain('INV-100');

    insertStockItemQuery(db, { id: 'it_raw', name: 'Raw Part', unit_id: 'unit_pcs', hsn_code: '7318' });
    insertStockItemQuery(db, { id: 'it_fg', name: 'Finished Box', unit_id: 'unit_pcs', hsn_code: '8471' });
    const bom = createOrUpdateBom(db, {
      itemId: 'it_fg',
      name: 'Box BOM',
      outputQtyMilli: 1000,
      lines: [{ componentItemId: 'it_raw', qtyMilli: 2000, scrapBp: 0 }]
    });
    setBooksLockDate(db, '2024-06-15');
    expect(() =>
      executeManufacturingJournal(db, {
        bomId: bom.id,
        producedQtyMilli: 1000,
        destinationGodownId: 'godown_main',
        sourceGodownId: 'godown_main',
        date: '2024-06-10'
      })
    ).toThrow();
    const mfg = executeManufacturingJournal(db, {
      bomId: bom.id,
      producedQtyMilli: 1000,
      destinationGodownId: 'godown_main',
      sourceGodownId: 'godown_main',
      date: '2024-06-20'
    });
    const mfgHdr = db.prepare('SELECT voucher_number FROM vouchers WHERE id = ?').get(mfg.voucherId) as { voucher_number: string };
    expect(mfgHdr.voucher_number).not.toMatch(/^MFG-\d{6}$/);

    const srcPath = path.join(tmpDir, 'source_split.lekha');
    const priorPath = path.join(tmpDir, 'prior.lekha');
    const newPath = path.join(tmpDir, 'new.lekha');
    const diskDb = new Database(srcPath);
    runMigrations(diskDb, srcPath, MIGRATIONS_DIR);
    seedMinimalCompany(diskDb);
    diskDb.prepare(`INSERT INTO financial_years (id, label, start_date, end_date, status) VALUES ('fy_2025_26', 'FY 2025-26', '2025-04-01', '2026-03-31', 'open')`).run();
    postVoucher(diskDb, {
      voucherTypeId: 'vtype_receipt',
      voucherType: 'Receipt',
      date: '2024-06-06',
      chequeNo: '777111',
      entries: [
        { ledgerId: 'led_bank', type: 'Dr', amountPaise: 10000 },
        { ledgerId: 'led_cust', type: 'Cr', amountPaise: 10000 }
      ]
    });
    diskDb.close();

    const splitRes = splitCompanyDatabase({
      sourcePath: srcPath,
      splitDate: '2025-04-01',
      archiveFilePath: priorPath,
      activeFilePath: newPath
    });
    expect(splitRes.success).toBe(true);
    expect(fs.existsSync(splitRes.archiveFilePath)).toBe(true);
    expect(fs.existsSync(splitRes.activeFilePath)).toBe(true);
  });
});
