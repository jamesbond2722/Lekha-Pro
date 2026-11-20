import type { SqliteDatabase } from '../../db/types';
import { generateIcaiBalanceSheetReport, generateIcaiProfitAndLossReport } from './icaiReports';

export interface CapitalNoteRow {
  partnerId: string;
  name: string;
  profitShareBp: number;
  openingBalancePaise: number;
  capitalIntroducedPaise: number;
  remunerationPaise: number;
  interestPaise: number;
  withdrawalsPaise: number;
  shareOfProfitPaise: number;
  closingBalancePaise: number;
}

export interface CapitalAccountsNoteReport {
  entityType: 'PROPRIETORSHIP' | 'PARTNERSHIP' | string;
  asOfDate: string;
  rows: CapitalNoteRow[];
  totals: CapitalNoteRow;
  ownersFundBalanceSheetPaise: number;
  differencePaise: number;
  isTiedOut: boolean;
}

export function generateCapitalAccountsNoteReport(
  db: SqliteDatabase,
  filter?: { fromDate?: string; toDate?: string }
): CapitalAccountsNoteReport {
  const profile = db.prepare('SELECT entity_type FROM entity_profile LIMIT 1').get() as { entity_type: string } | undefined;
  const entityType = profile?.entity_type || 'PROPRIETORSHIP';
  const toDate = filter?.toDate || new Date().toISOString().split('T')[0];
  const fromDate = filter?.fromDate || '1970-01-01';

  const rows: CapitalNoteRow[] = [];

  if (entityType === 'PARTNERSHIP') {
    const partners = db.prepare('SELECT * FROM partners WHERE is_active = 1 ORDER BY created_at ASC').all() as any[];

    for (const p of partners) {
      const capLedger = db.prepare("SELECT * FROM ledgers WHERE partner_id = ? AND partner_role = 'CAPITAL' LIMIT 1").get(p.id) as any;
      const curLedger = db.prepare("SELECT * FROM ledgers WHERE partner_id = ? AND partner_role = 'CURRENT' LIMIT 1").get(p.id) as any;
      const drwLedger = db.prepare("SELECT * FROM ledgers WHERE partner_id = ? AND partner_role = 'DRAWINGS' LIMIT 1").get(p.id) as any;

      // 1. Opening balance
      let openingPaise = 0;
      if (capLedger) {
        openingPaise += capLedger.opening_balance_type === 'Cr' ? capLedger.opening_balance_paise : -capLedger.opening_balance_paise;
      }
      if (curLedger) {
        openingPaise += curLedger.opening_balance_type === 'Cr' ? curLedger.opening_balance_paise : -curLedger.opening_balance_paise;
      }
      if (drwLedger) {
        openingPaise -= drwLedger.opening_balance_type === 'Dr' ? drwLedger.opening_balance_paise : -drwLedger.opening_balance_paise;
      }

      // 2. Capital introduced during period (credits to Capital A/c)
      let introducedPaise = 0;
      if (capLedger) {
        const row = db.prepare(`
          SELECT COALESCE(SUM(ve.amount_paise), 0) as amt
          FROM voucher_entries ve
          JOIN vouchers v ON ve.voucher_id = v.id
          WHERE ve.ledger_id = ? AND ve.type = 'Cr' AND v.is_cancelled = 0
            AND v.date >= ? AND v.date <= ?
        `).get(capLedger.id, fromDate, toDate) as { amt: number };
        introducedPaise = row?.amt || 0;
      }

      // 3. Current Account movements: Interest, Remuneration, Profit share
      let interestPaise = 0;
      let remunerationPaise = 0;
      let profitSharePaise = 0;

      if (curLedger) {
        // Query all vouchers touching current account
        const curEntries = db.prepare(`
          SELECT ve.type, ve.amount_paise, v.id as voucher_id, v.narration
          FROM voucher_entries ve
          JOIN vouchers v ON ve.voucher_id = v.id
          WHERE ve.ledger_id = ? AND v.is_cancelled = 0
            AND v.date >= ? AND v.date <= ?
        `).all(curLedger.id, fromDate, toDate) as Array<{ type: 'Dr' | 'Cr'; amount_paise: number; voucher_id: string; narration: string }>;

        for (const ce of curEntries) {
          // Look at other entries in the same voucher to identify nature
          const otherEntries = db.prepare(`
            SELECT ve.amount_paise, ve.type, l.name, l.partner_role
            FROM voucher_entries ve
            JOIN ledgers l ON ve.ledger_id = l.id
            WHERE ve.voucher_id = ? AND ve.ledger_id != ?
          `).all(ce.voucher_id, curLedger.id) as Array<{ amount_paise: number; type: string; name: string; partner_role: string }>;

          const isInterest = otherEntries.some(o => o.partner_role === 'INTEREST' || o.name.toLowerCase().includes('interest on partner'));
          const isRemun = otherEntries.some(o => o.partner_role === 'REMUNERATION' || o.name.toLowerCase().includes('partner') && o.name.toLowerCase().includes('remuneration'));
          const isProfit = otherEntries.some(o => o.name.toLowerCase().includes('appropriation') || o.name === 'Profit & Loss A/c');

          if (isInterest) {
            interestPaise += (ce.type === 'Cr' ? ce.amount_paise : -ce.amount_paise);
          } else if (isRemun) {
            remunerationPaise += (ce.type === 'Cr' ? ce.amount_paise : -ce.amount_paise);
          } else if (isProfit) {
            profitSharePaise += (ce.type === 'Cr' ? ce.amount_paise : -ce.amount_paise);
          }
        }
      }

      // 4. Withdrawals during period (debits to Drawings A/c or debits to Current A/c)
      let withdrawalsPaise = 0;
      if (drwLedger) {
        const row = db.prepare(`
          SELECT COALESCE(SUM(ve.amount_paise), 0) as amt
          FROM voucher_entries ve
          JOIN vouchers v ON ve.voucher_id = v.id
          WHERE ve.ledger_id = ? AND ve.type = 'Dr' AND v.is_cancelled = 0
            AND v.date >= ? AND v.date <= ?
        `).get(drwLedger.id, fromDate, toDate) as { amt: number };
        withdrawalsPaise = row?.amt || 0;
      }

      // Closing balance = Opening + Introduced + Remuneration + Interest + Profit share - Withdrawals
      const closingBalancePaise = openingPaise + introducedPaise + remunerationPaise + interestPaise + profitSharePaise - withdrawalsPaise;

      rows.push({
        partnerId: p.id,
        name: p.name,
        profitShareBp: p.profit_share_bp,
        openingBalancePaise: openingPaise,
        capitalIntroducedPaise: introducedPaise,
        remunerationPaise: remunerationPaise,
        interestPaise: interestPaise,
        withdrawalsPaise: withdrawalsPaise,
        shareOfProfitPaise: profitSharePaise,
        closingBalancePaise: closingBalancePaise
      });
    }
  } else {
    // PROPRIETORSHIP
    const settings = db.prepare('SELECT company_name, trade_name FROM settings WHERE id = ?').get('current') as any;
    const ownerName = settings?.company_name || 'Proprietor';

    const capLedger = db.prepare("SELECT * FROM ledgers WHERE name LIKE '%Capital A/c%' LIMIT 1").get() as any;
    const drwLedger = db.prepare("SELECT * FROM ledgers WHERE name LIKE '%Drawings%' LIMIT 1").get() as any;

    let openingPaise = 0;
    if (capLedger) {
      openingPaise += capLedger.opening_balance_type === 'Cr' ? capLedger.opening_balance_paise : -capLedger.opening_balance_paise;
    }
    if (drwLedger) {
      openingPaise -= drwLedger.opening_balance_type === 'Dr' ? drwLedger.opening_balance_paise : -drwLedger.opening_balance_paise;
    }

    let introducedPaise = 0;
    if (capLedger) {
      const row = db.prepare(`
        SELECT COALESCE(SUM(ve.amount_paise), 0) as amt
        FROM voucher_entries ve
        JOIN vouchers v ON ve.voucher_id = v.id
        WHERE ve.ledger_id = ? AND ve.type = 'Cr' AND v.is_cancelled = 0
          AND v.date >= ? AND v.date <= ?
      `).get(capLedger.id, fromDate, toDate) as { amt: number };
      introducedPaise = row?.amt || 0;
    }

    let withdrawalsPaise = 0;
    if (drwLedger) {
      const row = db.prepare(`
        SELECT COALESCE(SUM(ve.amount_paise), 0) as amt
        FROM voucher_entries ve
        JOIN vouchers v ON ve.voucher_id = v.id
        WHERE ve.ledger_id = ? AND ve.type = 'Dr' AND v.is_cancelled = 0
          AND v.date >= ? AND v.date <= ?
      `).get(drwLedger.id, fromDate, toDate) as { amt: number };
      withdrawalsPaise = row?.amt || 0;
    }

    // Profit is net profit from P&L report
    const pnlReport = generateIcaiProfitAndLossReport(db, { fromDate, toDate });
    const netProfitPaise = pnlReport.netProfitPaise || 0;

    const closingBalancePaise = openingPaise + introducedPaise + netProfitPaise - withdrawalsPaise;

    rows.push({
      partnerId: 'proprietor_1',
      name: ownerName,
      profitShareBp: 10000,
      openingBalancePaise: openingPaise,
      capitalIntroducedPaise: introducedPaise,
      remunerationPaise: 0,
      interestPaise: 0,
      withdrawalsPaise: withdrawalsPaise,
      shareOfProfitPaise: netProfitPaise,
      closingBalancePaise: closingBalancePaise
    });
  }

  // Totals row
  const totals: CapitalNoteRow = {
    partnerId: 'TOTAL',
    name: 'Total',
    profitShareBp: rows.reduce((acc, r) => acc + r.profitShareBp, 0),
    openingBalancePaise: rows.reduce((acc, r) => acc + r.openingBalancePaise, 0),
    capitalIntroducedPaise: rows.reduce((acc, r) => acc + r.capitalIntroducedPaise, 0),
    remunerationPaise: rows.reduce((acc, r) => acc + r.remunerationPaise, 0),
    interestPaise: rows.reduce((acc, r) => acc + r.interestPaise, 0),
    withdrawalsPaise: rows.reduce((acc, r) => acc + r.withdrawalsPaise, 0),
    shareOfProfitPaise: rows.reduce((acc, r) => acc + r.shareOfProfitPaise, 0),
    closingBalancePaise: rows.reduce((acc, r) => acc + r.closingBalancePaise, 0)
  };

  // Tie-out to Balance Sheet Owners' Fund (BS.L.OF)
  const bs = generateIcaiBalanceSheetReport(db, { toDate });
  const ownersFundLine = bs.lines?.find(l => l.lineCode === 'BS.L.OF');
  const ownersFundPaise = ownersFundLine ? ownersFundLine.currentAmountPaise : 0;

  const diff = totals.closingBalancePaise - ownersFundPaise;

  return {
    entityType,
    asOfDate: toDate,
    rows,
    totals,
    ownersFundBalanceSheetPaise: ownersFundPaise,
    differencePaise: diff,
    isTiedOut: diff === 0
  };
}
