import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import { seedCompanyDatabase } from '../electron/db/queries';
import { postVoucher } from '../electron/engine/postVoucher';
import { 
  allocateRemainingProfit, 
  calculatePartnerAllocations, 
  postProfitAllocationVouchers 
} from '../electron/engine/profitAllocation';
import { generateCapitalAccountsNoteReport } from '../electron/engine/reports/capitalAccountsNote';
import { insertPartnerQuery, updatePartnerQuery } from '../electron/db/queries/partnerQueries';

describe('Task A10: Partners, Capital Note, and Profit Allocation Engine', () => {
  const testDir = path.resolve(__dirname, '../temp_test_alloc_db');

  beforeEach(() => {
    if (!fs.existsSync(testDir)) {
      fs.mkdirSync(testDir, { recursive: true });
    }
  });

  afterEach(() => {
    try {
      if (fs.existsSync(testDir)) {
        fs.rmSync(testDir, { recursive: true, force: true });
      }
    } catch {}
  });

  it('Section 7.4 Rounding Scenario: 3333/3333/3334 bp with 1-paisa remainder to largest partner', () => {
    const partners = [
      { id: 'p1', profit_share_bp: 3333 },
      { id: 'p2', profit_share_bp: 3333 },
      { id: 'p3', profit_share_bp: 3334 }
    ];

    const profitPaise = 10001; // ₹100.01
    const allocation = allocateRemainingProfit(profitPaise, partners);

    expect(allocation.get('p1')).toBe(3333);
    expect(allocation.get('p2')).toBe(3333);
    expect(allocation.get('p3')).toBe(3335); // 3334 + 1 paisa remainder

    const sum = (allocation.get('p1') || 0) + (allocation.get('p2') || 0) + (allocation.get('p3') || 0);
    expect(sum).toBe(10001); // Exact match, zero drift!
  });

  it('Automatic partner ledger creation on inserting new partner', () => {
    const dbPath = path.join(testDir, `partner_create_${Date.now()}.lekha`);
    seedCompanyDatabase({
      filePath: dbPath,
      companyName: 'Firm Alpha',
      state: 'Maharashtra',
      stateCode: '27',
      financialYearStart: '2024-04-01',
      financialYearEnd: '2025-03-31',
      booksBeginningFrom: '2024-04-01',
      entityType: 'PARTNERSHIP',
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_IV',
      gstScheme: 'REGULAR',
      partners: [{ name: 'Partner One', profitShareBp: 10000 }]
    });

    const db = new Database(dbPath);
    try {
      const p = insertPartnerQuery(db, {
        name: 'Partner Two',
        pan: 'ABCDE1234F',
        profit_share_bp: 4000,
        interest_rate_bp: 1200,
        agreed_capital_paise: 50000000
      });

      expect(p.id).toBeDefined();
      expect(p.name).toBe('Partner Two');

      // Check that 3 ledgers were created
      const cap = db.prepare("SELECT * FROM ledgers WHERE partner_id = ? AND partner_role = 'CAPITAL'").get(p.id) as any;
      const cur = db.prepare("SELECT * FROM ledgers WHERE partner_id = ? AND partner_role = 'CURRENT'").get(p.id) as any;
      const drw = db.prepare("SELECT * FROM ledgers WHERE partner_id = ? AND partner_role = 'DRAWINGS'").get(p.id) as any;

      expect(cap).toBeDefined();
      expect(cap.name).toBe('Partner Two Capital A/c');
      expect(cur).toBeDefined();
      expect(cur.name).toBe('Partner Two Current A/c');
      expect(drw).toBeDefined();
      expect(drw.name).toBe('Partner Two Drawings A/c');

      // Check updating partner name updates ledgers
      updatePartnerQuery(db, { id: p.id, name: 'Partner Two Renamed' });
      const capUpdated = db.prepare("SELECT name FROM ledgers WHERE id = ?").get(cap.id) as any;
      expect(capUpdated.name).toBe('Partner Two Renamed Capital A/c');
    } finally {
      db.close();
    }
  });

  it('Section 7.3 Golden Scenario B: Partnership Firm full lifecycle, profit allocation & capital note tie-out', () => {
    const dbPath = path.join(testDir, `golden_scenario_b_${Date.now()}.lekha`);

    // 1. Seed Partnership Firm with Partner A (60%) and Partner B (40%)
    seedCompanyDatabase({
      filePath: dbPath,
      companyName: 'AB Enterprises',
      state: 'Maharashtra',
      stateCode: '27',
      financialYearStart: '2024-04-01',
      financialYearEnd: '2025-03-31',
      booksBeginningFrom: '2024-04-01',
      entityType: 'PARTNERSHIP',
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_IV',
      gstScheme: 'REGULAR',
      partners: [
        { name: 'Partner A', profitShareBp: 6000, interestRateBp: 1000, agreedCapitalPaise: 60000000 },
        { name: 'Partner B', profitShareBp: 4000, interestRateBp: 1000, agreedCapitalPaise: 40000000 }
      ]
    });

    const db = new Database(dbPath);
    try {
      const pA = (db.prepare("SELECT id FROM partners WHERE name = 'Partner A'").get() as any).id;
      const pB = (db.prepare("SELECT id FROM partners WHERE name = 'Partner B'").get() as any).id;

      const cashId = (db.prepare("SELECT id FROM ledgers WHERE name = 'Cash'").get() as any).id;
      const capAId = (db.prepare("SELECT id FROM ledgers WHERE partner_id = ? AND partner_role = 'CAPITAL'").get(pA) as any).id;
      const capBId = (db.prepare("SELECT id FROM ledgers WHERE partner_id = ? AND partner_role = 'CAPITAL'").get(pB) as any).id;
      const drwAId = (db.prepare("SELECT id FROM ledgers WHERE partner_id = ? AND partner_role = 'DRAWINGS'").get(pA) as any).id;
      const drwBId = (db.prepare("SELECT id FROM ledgers WHERE partner_id = ? AND partner_role = 'DRAWINGS'").get(pB) as any).id;
      const salesId = (db.prepare("SELECT id FROM ledgers WHERE name = 'Sales'").get() as any).id;

      // Step 1: Capital introduced: A ₹6,00,000 (60,000,000 paise), B ₹4,00,000 (40,000,000 paise)
      postVoucher(db, {
        voucherType: 'Receipt',
        voucherNumber: 'REC-001',
        date: '2024-04-01',
        partyLedgerId: capAId,
        narration: 'Capital introduced by Partner A',
        totalPaise: 60000000,
        entries: [
          { ledgerId: cashId, type: 'Dr', amountPaise: 60000000 },
          { ledgerId: capAId, type: 'Cr', amountPaise: 60000000 }
        ]
      });

      postVoucher(db, {
        voucherType: 'Receipt',
        voucherNumber: 'REC-002',
        date: '2024-04-01',
        partyLedgerId: capBId,
        narration: 'Capital introduced by Partner B',
        totalPaise: 40000000,
        entries: [
          { ledgerId: cashId, type: 'Dr', amountPaise: 40000000 },
          { ledgerId: capBId, type: 'Cr', amountPaise: 40000000 }
        ]
      });

      // Step 2: Sales generating ₹3,00,000 profit before partner items
      postVoucher(db, {
        voucherType: 'Sales',
        voucherNumber: 'SAL-001',
        date: '2024-06-01',
        partyLedgerId: cashId,
        narration: 'Operating sales',
        totalPaise: 30000000,
        entries: [
          { ledgerId: cashId, type: 'Dr', amountPaise: 30000000 },
          { ledgerId: salesId, type: 'Cr', amountPaise: 30000000 }
        ]
      });

      // Step 3: Withdrawals: A ₹30,000, B ₹20,000
      postVoucher(db, {
        voucherType: 'Payment',
        voucherNumber: 'PAY-001',
        date: '2024-08-01',
        narration: 'Drawings by Partner A',
        totalPaise: 3000000,
        entries: [
          { ledgerId: drwAId, type: 'Dr', amountPaise: 3000000 },
          { ledgerId: cashId, type: 'Cr', amountPaise: 3000000 }
        ]
      });

      postVoucher(db, {
        voucherType: 'Payment',
        voucherNumber: 'PAY-002',
        date: '2024-08-01',
        narration: 'Drawings by Partner B',
        totalPaise: 2000000,
        entries: [
          { ledgerId: drwBId, type: 'Dr', amountPaise: 2000000 },
          { ledgerId: cashId, type: 'Cr', amountPaise: 2000000 }
        ]
      });

      // Step 4: Run calculatePartnerAllocations
      // Interest: A 10% on 6L = 60,000 (6,000,000 paise), B 10% on 4L = 40,000 (4,000,000 paise)
      // Remuneration: ₹60,000 each (6,000,000 paise)
      // Remaining profit: 3,00,000 - 1,00,000 - 1,20,000 = 80,000 (8,000,000 paise)
      // A (60%): ₹48,000 (4,800,000 paise), B (40%): ₹32,000 (3,200,000 paise)
      const allocCalc = calculatePartnerAllocations(db, {
        netProfitPaise: 30000000,
        remunerationPaise: {
          [pA]: 6000000,
          [pB]: 6000000
        }
      });

      expect(allocCalc.totalInterestPaise).toBe(10000000); // ₹1,00,000
      expect(allocCalc.totalRemunerationPaise).toBe(12000000); // ₹1,20,000
      expect(allocCalc.remainingProfitPaise).toBe(8000000); // ₹80,000

      const allocA = allocCalc.allocations.find(a => a.partnerId === pA)!;
      const allocB = allocCalc.allocations.find(a => a.partnerId === pB)!;

      expect(allocA.interestPaise).toBe(6000000); // ₹60,000
      expect(allocA.remunerationPaise).toBe(6000000); // ₹60,000
      expect(allocA.profitSharePaise).toBe(4800000); // ₹48,000
      expect(allocA.totalAllocationPaise).toBe(16800000); // ₹1,68,000

      expect(allocB.interestPaise).toBe(4000000); // ₹40,000
      expect(allocB.remunerationPaise).toBe(6000000); // ₹60,000
      expect(allocB.profitSharePaise).toBe(3200000); // ₹32,000
      expect(allocB.totalAllocationPaise).toBe(13200000); // ₹1,32,000

      // Step 5: Post Profit Allocation Vouchers
      const postRes = postProfitAllocationVouchers(db, {
        date: '2025-03-31',
        netProfitPaise: 30000000,
        allocations: allocCalc.allocations
      });
      expect(postRes.success).toBe(true);
      expect(postRes.voucherIds.length).toBe(3); // Interest, Remuneration, Profit share

      // Step 6: Generate Capital Accounts Note report and verify against Section 7.3 Golden Table
      const noteReport = generateCapitalAccountsNoteReport(db, { toDate: '2025-03-31' });

      const rowA = noteReport.rows.find(r => r.partnerId === pA)!;
      const rowB = noteReport.rows.find(r => r.partnerId === pB)!;

      // Partner A: Opening 0, Introduced 6,00,000, Interest 60,000, Remun 60,000, Profit 48,000, Withdrawals 30,000 -> Closing 7,38,000
      expect(rowA.capitalIntroducedPaise).toBe(60000000);
      expect(rowA.interestPaise).toBe(6000000);
      expect(rowA.remunerationPaise).toBe(6000000);
      expect(rowA.shareOfProfitPaise).toBe(4800000);
      expect(rowA.withdrawalsPaise).toBe(3000000);
      expect(rowA.closingBalancePaise).toBe(73800000); // ₹7,38,000 exactly!

      // Partner B: Opening 0, Introduced 4,00,000, Interest 40,000, Remun 60,000, Profit 32,000, Withdrawals 20,000 -> Closing 5,12,000
      expect(rowB.capitalIntroducedPaise).toBe(40000000);
      expect(rowB.interestPaise).toBe(4000000);
      expect(rowB.remunerationPaise).toBe(6000000);
      expect(rowB.shareOfProfitPaise).toBe(3200000);
      expect(rowB.withdrawalsPaise).toBe(2000000);
      expect(rowB.closingBalancePaise).toBe(51200000); // ₹5,12,000 exactly!

      // Total Closing: ₹12,50,000
      expect(noteReport.totals.closingBalancePaise).toBe(125000000);

      // Tie-Out Check: must equal Balance Sheet Owners' Fund (BS.L.OF)
      expect(noteReport.ownersFundBalanceSheetPaise).toBe(125000000);
      expect(noteReport.differencePaise).toBe(0);
      expect(noteReport.isTiedOut).toBe(true); // Reconciled!
    } finally {
      db.close();
    }
  });
});
