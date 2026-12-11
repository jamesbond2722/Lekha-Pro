import type { SqliteDatabase } from '../../db/types';

export interface LedgerInfoMeta {
  id: string;
  name: string;
  alias?: string | null;
  groupName: string;
  nature: string;
  gstin?: string | null;
}

export interface LedgerStatementEntryLine {
  ledgerId: string;
  ledgerName: string;
  side: 'Dr' | 'Cr';
  amountPaise: number;
}

export interface FullLedgerRow {
  id: string;
  date: string;
  voucherNumber: string;
  voucherType: string;
  particulars: string;
  narration: string | null;
  isOptional: boolean;
  entries: LedgerStatementEntryLine[];
  itemsSummary: string;
  entriesSummary: string;
  billRefsSummary: string;
  debitPaise: number;
  creditPaise: number;
  runningBalancePaise: number;
}

export interface LedgerMonthlyRow {
  monthKey: string;
  monthLabel: string;
  fromDate: string;
  toDate: string;
  debitPaise: number;
  creditPaise: number;
  closingPaise: number;
}

export interface FullLedgerStatementResult {
  ledger: LedgerInfoMeta | null;
  openingPaise: number;
  totalDrPaise: number;
  totalCrPaise: number;
  closingPaise: number;
  rows: FullLedgerRow[];
  monthly: LedgerMonthlyRow[];
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function buildMonthRange(fromIso: string, toIso: string): Array<{ monthKey: string; monthLabel: string; fromDate: string; toDate: string }> {
  const start = new Date(`${fromIso.slice(0, 7)}-01T00:00:00Z`);
  const end = new Date(`${toIso.slice(0, 7)}-01T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return [];

  const buckets: Array<{ monthKey: string; monthLabel: string; fromDate: string; toDate: string }> = [];
  const cur = new Date(start);
  let safety = 0;
  while (cur <= end && safety < 36) {
    safety += 1;
    const y = cur.getUTCFullYear();
    const m = cur.getUTCMonth();
    const mm = String(m + 1).padStart(2, '0');
    const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    buckets.push({
      monthKey: `${y}-${mm}`,
      monthLabel: `${MONTH_NAMES[m]} ${y}`,
      fromDate: `${y}-${mm}-01`,
      toDate: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`
    });
    cur.setUTCMonth(cur.getUTCMonth() + 1);
  }
  return buckets;
}

export function generateFullLedgerStatement(
  db: SqliteDatabase,
  params: { ledgerId?: string; ledgerName?: string; fromDate?: string; toDate?: string }
): FullLedgerStatementResult {
  let ledgerRow: any = null;
  if (params.ledgerId) {
    ledgerRow = db
      .prepare(
        `SELECT l.id, l.name, l.alias, l.gstin, l.opening_balance_paise, l.opening_balance_type,
                COALESCE(g.name, 'General') as group_name, COALESCE(g.nature, 'Asset') as nature
         FROM ledgers l LEFT JOIN account_groups g ON l.group_id = g.id WHERE l.id = ?`
      )
      .get(params.ledgerId);
  }
  if (!ledgerRow && params.ledgerName) {
    ledgerRow = db
      .prepare(
        `SELECT l.id, l.name, l.alias, l.gstin, l.opening_balance_paise, l.opening_balance_type,
                COALESCE(g.name, 'General') as group_name, COALESCE(g.nature, 'Asset') as nature
         FROM ledgers l LEFT JOIN account_groups g ON l.group_id = g.id
         WHERE LOWER(l.name) = LOWER(?) LIMIT 1`
      )
      .get(params.ledgerName);
  }

  if (!ledgerRow) {
    return { ledger: null, openingPaise: 0, totalDrPaise: 0, totalCrPaise: 0, closingPaise: 0, rows: [], monthly: [] };
  }

  const settings = db
    .prepare('SELECT financial_year_start, financial_year_end FROM settings WHERE id = ?')
    .get('current') as { financial_year_start?: string; financial_year_end?: string } | undefined;

  const fromDate = params.fromDate || settings?.financial_year_start || '1970-01-01';
  const toDate = params.toDate || settings?.financial_year_end || '2099-12-31';

  const rawOp = ledgerRow.opening_balance_paise || 0;
  let running = ledgerRow.opening_balance_type === 'Cr' ? -rawOp : rawOp;

  const priorRows = db
    .prepare(
      `SELECT ve.type, SUM(ve.amount_paise) as total
       FROM voucher_entries ve
       JOIN vouchers v ON ve.voucher_id = v.id
       WHERE ve.ledger_id = ? AND v.date < ? AND v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0
       GROUP BY ve.type`
    )
    .all(ledgerRow.id, fromDate) as Array<{ type: string; total: number }>;

  for (const p of priorRows) {
    running += p.type === 'Dr' ? p.total || 0 : -(p.total || 0);
  }
  const openingPaise = running;

  const entries = db
    .prepare(
      `SELECT v.id, v.date, v.voucher_number as voucherNumber, v.voucher_type as voucherType,
              v.narration, COALESCE(v.is_optional, 0) as isOptional, v.party_ledger_id as partyLedgerId,
              SUM(CASE WHEN ve.type = 'Dr' THEN ve.amount_paise ELSE 0 END) as drPaise,
              SUM(CASE WHEN ve.type = 'Cr' THEN ve.amount_paise ELSE 0 END) as crPaise,
              MIN(v.created_at) as sortCreatedAt
       FROM voucher_entries ve
       JOIN vouchers v ON ve.voucher_id = v.id
       WHERE ve.ledger_id = ? AND v.date >= ? AND v.date <= ? AND v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0
       GROUP BY v.id
       ORDER BY v.date ASC, sortCreatedAt ASC`
    )
    .all(ledgerRow.id, fromDate, toDate) as any[];

  const voucherIds = entries.map((e) => e.id as string);
  const allVoucherLinesMap = new Map<string, Array<{ ledgerId: string; name: string; type: string; amount: number }>>();
  const stockSummaryMap = new Map<string, string>();
  for (let i = 0; i < voucherIds.length; i += 400) {
    const batchIds = voucherIds.slice(i, i + 400);
    const placeholders = batchIds.map(() => '?').join(',');
    const lineRows = db
      .prepare(
        `SELECT ve.voucher_id, ve.ledger_id, ve.type, SUM(ve.amount_paise) as amount_paise,
                COALESCE(l.name, ve.ledger_id) as ledger_name
         FROM voucher_entries ve LEFT JOIN ledgers l ON ve.ledger_id = l.id
         WHERE ve.voucher_id IN (${placeholders})
         GROUP BY ve.voucher_id, ve.ledger_id, ve.type
         ORDER BY MIN(ve.entry_index) ASC`
      )
      .all(...batchIds) as any[];
    for (const r of lineRows) {
      const list = allVoucherLinesMap.get(r.voucher_id) || [];
      list.push({ ledgerId: r.ledger_id, name: r.ledger_name, type: r.type, amount: r.amount_paise });
      allVoucherLinesMap.set(r.voucher_id, list);
    }
    try {
      const smRows = db
        .prepare(
          `SELECT sm.voucher_id, si.name as item_name, sm.qty_milli, COALESCE(u.symbol, '') as unit_symbol, sm.amount_paise
           FROM stock_movements sm
           LEFT JOIN stock_items si ON si.id = sm.item_id
           LEFT JOIN units u ON u.id = si.unit_id
           WHERE sm.voucher_id IN (${placeholders})
           ORDER BY sm.voucher_entry_index ASC`
        )
        .all(...batchIds) as any[];
      const groupedSm = new Map<string, string[]>();
      for (const s of smRows) {
        if (!s.item_name) continue;
        const arr = groupedSm.get(s.voucher_id) || [];
        const qtyStr = ((s.qty_milli || 0) / 1000).toString();
        arr.push(`${s.item_name} (${qtyStr}${s.unit_symbol ? ` ${s.unit_symbol}` : ''})`);
        groupedSm.set(s.voucher_id, arr);
      }
      for (const [vid, items] of groupedSm.entries()) {
        stockSummaryMap.set(vid, items.join(', '));
      }
    } catch { /* older test schemas without stock_movements */ }
  }

  let totalDrPaise = 0;
  let totalCrPaise = 0;
  const rows: FullLedgerRow[] = [];
  const monthSums = new Map<string, { dr: number; cr: number }>();

  for (const e of entries) {
    const dr = Math.round(e.drPaise || 0);
    const cr = Math.round(e.crPaise || 0);
    running += dr - cr;
    totalDrPaise += dr;
    totalCrPaise += cr;

    const dominantType = dr >= cr ? 'Dr' : 'Cr';
    const lines = allVoucherLinesMap.get(e.id) || [];
    const oppAll = lines.filter((l) => l.ledgerId !== ledgerRow.id && l.type !== dominantType);
    const oppClean = oppAll.filter((l) => !/round[\s_-]*off/i.test(l.name));
    const opp = oppClean.length > 0 ? oppClean : oppAll;
    const partyMatch = e.partyLedgerId ? opp.find((l) => l.ledgerId === e.partyLedgerId) : undefined;
    const particulars =
      opp.length === 0
        ? e.voucherType
        : opp.length === 1
          ? opp[0].name
          : partyMatch
            ? `${partyMatch.name} (+${opp.length - 1} more)`
            : `${opp[0].name} (+${opp.length - 1} more)`;
    const itemNote = stockSummaryMap.get(e.id);
    const ledgerNote = lines.map((l) => `${l.name} (${l.type})`).join(' • ');
    const entriesSummary = itemNote ? `${ledgerNote} | Items: ${itemNote}` : ledgerNote;

    const mk = String(e.date).slice(0, 7);
    const bucket = monthSums.get(mk) || { dr: 0, cr: 0 };
    bucket.dr += dr;
    bucket.cr += cr;
    monthSums.set(mk, bucket);

    rows.push({
      id: e.id,
      date: e.date,
      voucherNumber: e.voucherNumber,
      voucherType: e.voucherType,
      particulars,
      narration: e.narration || null,
      isOptional: Boolean(e.isOptional),
      entries: lines.map((l) => ({
        ledgerId: l.ledgerId,
        ledgerName: l.name,
        side: l.type === 'Cr' ? 'Cr' : 'Dr',
        amountPaise: Math.round(l.amount || 0),
      })),
      itemsSummary: itemNote || '',
      entriesSummary,
      billRefsSummary: '',
      debitPaise: dr,
      creditPaise: cr,
      runningBalancePaise: running
    });
  }

  const mStart = fromDate > '1970-01-01' ? fromDate : (settings?.financial_year_start || `${new Date().getFullYear()}-04-01`);
  const mEnd = toDate < '2099-01-01' ? toDate : (settings?.financial_year_end || `${new Date().getFullYear() + 1}-03-31`);
  const buckets = buildMonthRange(mStart, mEnd);
  let monthRunning = openingPaise;
  const monthly: LedgerMonthlyRow[] = buckets.map((b) => {
    const m = monthSums.get(b.monthKey) || { dr: 0, cr: 0 };
    monthRunning += m.dr - m.cr;
    return {
      monthKey: b.monthKey,
      monthLabel: b.monthLabel,
      fromDate: b.fromDate,
      toDate: b.toDate,
      debitPaise: m.dr,
      creditPaise: m.cr,
      closingPaise: monthRunning
    };
  });

  return {
    ledger: {
      id: ledgerRow.id,
      name: ledgerRow.name,
      alias: ledgerRow.alias,
      groupName: ledgerRow.group_name,
      nature: ledgerRow.nature,
      gstin: ledgerRow.gstin
    },
    openingPaise,
    totalDrPaise,
    totalCrPaise,
    closingPaise: running,
    rows,
    monthly
  };
}
