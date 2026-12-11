/**
 * LekhaPro: TDS Challans, Form 26Q Returns & Form 16A Data
 * Rule: Strictly < 300 lines.
 * Rule: All amounts in integer paise, rates in basis points.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import type { TdsChallanRecord, TdsDeductionRecord } from './types';

export interface RecordChallanInput {
  challanNo: string;
  bsrCode: string;
  date: string;
  sectionCode: string;
  amountPaise: number;
  interestPaise?: number;
  feePaise?: number;
  filingQuarter: string; // e.g. 'Q1', 'Q2', 'Q3', 'Q4'
  deductionIds?: string[];
  voucherId?: string;
  context?: any;
}

export function recordTdsChallan(
  db: SqliteDatabase,
  input: RecordChallanInput
): TdsChallanRecord {
  const id = `tds_ch_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const interestPaise = input.interestPaise || 0;
  const feePaise = input.feePaise || 0;
  const totalPaidPaise = input.amountPaise + interestPaise + feePaise;

  return withAudit<TdsChallanRecord>({
    db,
    entityType: 'tds_challan',
    entityId: id,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      db.prepare(`
        INSERT INTO tds_challans (
          id, challan_no, bsr_code, date, section_code,
          amount_paise, interest_paise, fee_paise, total_paid_paise,
          filing_quarter, voucher_id, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id, input.challanNo.trim(), input.bsrCode.trim(), input.date,
        input.sectionCode.trim(), input.amountPaise, interestPaise, feePaise,
        totalPaidPaise, input.filingQuarter.toUpperCase(), input.voucherId || null, now
      );

      // Link any deduction records to this challan
      if (input.deductionIds && input.deductionIds.length > 0) {
        const placeholders = input.deductionIds.map(() => '?').join(',');
        db.prepare(`
          UPDATE tds_deductions
          SET challan_id = ?
          WHERE id IN (${placeholders})
        `).run(id, ...input.deductionIds);
      }

      return db.prepare('SELECT * FROM tds_challans WHERE id = ?').get(id) as TdsChallanRecord;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function getTdsChallansByQuarter(
  db: SqliteDatabase,
  quarter?: string
): TdsChallanRecord[] {
  if (!quarter || quarter.toUpperCase() === 'ALL') {
    return db.prepare('SELECT * FROM tds_challans ORDER BY date DESC, created_at DESC').all() as TdsChallanRecord[];
  }
  return db.prepare(`
    SELECT * FROM tds_challans
    WHERE filing_quarter = ?
    ORDER BY date ASC
  `).all(quarter.toUpperCase()) as TdsChallanRecord[];
}

export interface Form26QRow {
  deducteePan: string;
  deducteeName: string;
  sectionCode: string;
  paymentDate: string;
  amountPaidPaise: number;
  tdsDeductedPaise: number;
  rateBp: number;
  challanBsrCode: string;
  challanNo: string;
  challanDate: string;
}

function quarterMonths(quarter: string): string[] | null {
  const q = (quarter || '').toUpperCase();
  if (q === 'Q1') return ['04', '05', '06'];
  if (q === 'Q2') return ['07', '08', '09'];
  if (q === 'Q3') return ['10', '11', '12'];
  if (q === 'Q4') return ['01', '02', '03'];
  return null;
}

export function generateForm26QData(
  db: SqliteDatabase,
  options: { quarter: string; fy?: string }
): { rows: Form26QRow[]; totalAmountPaise: number; totalTdsPaise: number } {
  const qUpper = (options.quarter || '').toUpperCase();
  const months = quarterMonths(qUpper);
  const query = `
    SELECT
      COALESCE(l.pan, '') AS deducteePan,
      l.name AS deducteeName,
      d.section_code AS sectionCode,
      d.deducted_on AS paymentDate,
      d.base_paise AS amountPaidPaise,
      d.total_tds_paise AS tdsDeductedPaise,
      d.rate_bp AS rateBp,
      COALESCE(c.bsr_code, '') AS challanBsrCode,
      COALESCE(c.challan_no, '') AS challanNo,
      COALESCE(c.date, '') AS challanDate
    FROM tds_deductions d
    JOIN ledgers l ON d.party_id = l.id
    LEFT JOIN tds_challans c ON d.challan_id = c.id
    WHERE d.is_cancelled = 0
    ORDER BY d.deducted_on ASC
  `;

  const allRows = db.prepare(query).all() as Form26QRow[];
  const rows = !months || qUpper === 'ALL'
    ? allRows
    : allRows.filter((r) => {
        const mo = (r.paymentDate || '').slice(5, 7);
        return months.includes(mo);
      });

  let totalAmountPaise = 0;
  let totalTdsPaise = 0;
  for (const r of rows) {
    totalAmountPaise += r.amountPaidPaise;
    totalTdsPaise += r.tdsDeductedPaise;
  }

  return { rows, totalAmountPaise, totalTdsPaise };
}

export function exportForm26QJson(
  db: SqliteDatabase,
  options: { quarter: string; tan: string; deductorName: string; fy: string }
): string {
  const { rows, totalAmountPaise, totalTdsPaise } = generateForm26QData(db, { quarter: options.quarter, fy: options.fy });

  const exportObj = {
    form: '26Q',
    quarter: options.quarter,
    fy: options.fy,
    deductor: {
      tan: options.tan,
      name: options.deductorName
    },
    summary: {
      recordCount: rows.length,
      totalAmountPaidRupees: (totalAmountPaise / 100).toFixed(2),
      totalTdsDeductedRupees: (totalTdsPaise / 100).toFixed(2)
    },
    deducteeRecords: rows.map((r, idx) => ({
      slNo: idx + 1,
      pan: r.deducteePan || 'PANNOTAVBL',
      name: r.deducteeName,
      section: r.sectionCode,
      paymentDate: r.paymentDate,
      amountPaidRupees: (r.amountPaidPaise / 100).toFixed(2),
      ratePercent: (r.rateBp / 100).toFixed(2),
      tdsRupees: (r.tdsDeductedPaise / 100).toFixed(2),
      challanBsr: r.challanBsrCode,
      challanNo: r.challanNo,
      challanDate: r.challanDate
    }))
  };

  return JSON.stringify(exportObj, null, 2);
}

export interface Form16ACertificate {
  partyId: string;
  partyName: string;
  partyPan: string;
  sectionCode: string;
  quarter: string;
  totalGrossPaidPaise: number;
  totalTdsDeductedPaise: number;
  items: {
    sectionCode?: string;
    deductedOn: string;
    grossPaise: number;
    rateBp: number;
    tdsPaise: number;
    challanNo?: string;
    bsrCode?: string;
  }[];
}

export function generateForm16AData(
  db: SqliteDatabase,
  partyId: string,
  quarter: string
): Form16ACertificate {
  const party = db.prepare('SELECT id, name, pan FROM ledgers WHERE id = ?').get(partyId) as { id: string; name: string; pan: string } | undefined;
  if (!party) {
    throw new Error(`Party ${partyId} not found`);
  }

  const qUpper = (quarter || '').toUpperCase();
  const months = quarterMonths(qUpper);
  const query = `
    SELECT
      d.section_code AS sectionCode,
      d.deducted_on AS deductedOn,
      d.base_paise AS grossPaise,
      d.rate_bp AS rateBp,
      d.total_tds_paise AS tdsPaise,
      c.challan_no AS challanNo,
      c.bsr_code AS bsrCode,
      c.filing_quarter AS filingQuarter
    FROM tds_deductions d
    LEFT JOIN tds_challans c ON d.challan_id = c.id
    WHERE d.party_id = ?
      AND d.is_cancelled = 0
    ORDER BY d.deducted_on ASC
  `;

  const allItems = db.prepare(query).all(partyId) as any[];
  const items = !months || qUpper === 'ALL'
    ? allItems
    : allItems.filter((it) => {
        if (it.filingQuarter) return it.filingQuarter.toUpperCase() === qUpper;
        return months.includes((it.deductedOn || '').slice(5, 7));
      });

  let totalGrossPaidPaise = 0;
  let totalTdsDeductedPaise = 0;
  let sectionCode = '';

  for (const item of items) {
    totalGrossPaidPaise += item.grossPaise;
    totalTdsDeductedPaise += item.tdsPaise;
    if (!sectionCode && item.sectionCode) {
      sectionCode = item.sectionCode;
    }
  }

  return {
    partyId: party.id,
    partyName: party.name,
    partyPan: party.pan || 'PANNOTAVBL',
    sectionCode: sectionCode || 'N/A',
    quarter,
    totalGrossPaidPaise,
    totalTdsDeductedPaise,
    items
  };
}
