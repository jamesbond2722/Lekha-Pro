import * as crypto from 'crypto';
import type { SqliteDatabase } from '../db/types';
import { analyzeDocument, buildDrafts, learn } from '../../scan-engine/src/index';
import type {
  CompanyContext,
  KnownInvoice,
  LedgerRef,
  OcrDocument,
  ItemRef,
  SupplierTemplate,
} from '../../scan-engine/src/core/types';

export function buildCompanyContextForScan(db: SqliteDatabase, today?: string): CompanyContext {
  const settings = db.prepare('SELECT company_name, gstin, state_code FROM settings LIMIT 1').get() as any;
  const fyRow = db.prepare("SELECT start_date, end_date FROM financial_years ORDER BY CASE WHEN status='open' THEN 0 ELSE 1 END, start_date DESC LIMIT 1").get() as any;
  const lockRow = db.prepare('SELECT books_locked_till FROM lock_dates LIMIT 1').get() as any;

  const ledgerRows = db.prepare(`
    SELECT l.id, l.name, g.name AS group_name, l.gstin, l.state_code
    FROM ledgers l
    LEFT JOIN account_groups g ON l.group_id = g.id
    WHERE COALESCE(l.is_active, 1) = 1
  `).all() as any[];

  const ledgers: LedgerRef[] = ledgerRows.map((r) => ({
    id: r.id,
    name: r.name,
    groupName: r.group_name || 'Sundry Creditors',
    gstin: r.gstin || undefined,
    stateCode: r.state_code || (r.gstin ? String(r.gstin).slice(0, 2) : undefined),
  }));

  const itemRows = db.prepare(`
    SELECT si.id, si.name, si.hsn_code, u.name AS unit_name, si.gst_rate_percent
    FROM stock_items si
    LEFT JOIN units u ON si.unit_id = u.id
    WHERE COALESCE(si.is_active, 1) = 1
  `).all() as any[];

  const items: ItemRef[] = itemRows.map((r) => ({
    id: r.id,
    name: r.name,
    hsn: r.hsn_code || undefined,
    unit: r.unit_name || undefined,
    gstRateBp: typeof r.gst_rate_percent === 'number' ? r.gst_rate_percent * 100 : undefined,
  }));

  const knownRows = db.prepare(`
    SELECT v.id, v.voucher_number, v.reference_no, v.date, v.total_paise, pl.gstin AS supplier_gstin
    FROM vouchers v
    LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id
    WHERE v.voucher_type IN ('Purchase', 'Debit Note')
      AND v.is_cancelled = 0 AND v.is_optional = 0
    ORDER BY v.date DESC
    LIMIT 500
  `).all() as any[];

  const knownInvoices: KnownInvoice[] = knownRows
    .filter((r) => Boolean(r.supplier_gstin))
    .map((r) => ({
      supplierGstin: r.supplier_gstin,
      invoiceNo: r.reference_no || r.voucher_number,
      date: r.date,
      totalPaise: r.total_paise || 0,
      voucherId: r.id,
    }));

  const tplRows = db.prepare('SELECT supplier_key, template_json FROM supplier_templates').all() as any[];
  const templates: SupplierTemplate[] = [];
  for (const r of tplRows) {
    try {
      templates.push(JSON.parse(r.template_json));
    } catch (parseErr) {
      console.warn('[scanBridgeEngine] Skipping corrupt supplier template:', parseErr instanceof Error ? parseErr.message : String(parseErr));
    }
  }

  return {
    gstin: settings?.gstin || undefined,
    stateCode: settings?.state_code || undefined,
    name: settings?.company_name || 'Company',
    fyStart: fyRow?.start_date || '2026-04-01',
    fyEnd: fyRow?.end_date || '2027-03-31',
    today: today || new Date().toISOString().slice(0, 10),
    lockedBefore: lockRow?.books_locked_till || undefined,
    ledgers,
    items,
    knownInvoices,
    templates,
  };
}

export function analyzeOcrDocumentForCompany(
  db: SqliteDatabase,
  input: { fileName: string; doc: OcrDocument; today?: string }
) {
  const ctx = buildCompanyContextForScan(db, input.today);
  const result = analyzeDocument(input.doc, ctx);
  const drafts = buildDrafts(result, ctx, { fileHash: input.doc.fileHash });
  const scanId = `scan_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const topStatus = result.invoices[0]?.status || 'needs_attention';

  db.prepare(`
    INSERT INTO scan_documents (id, file_name, file_hash, status, result_json, voucher_id, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, NULL, ?, ?)
  `).run(
    scanId,
    input.fileName,
    input.doc.fileHash || scanId,
    topStatus,
    JSON.stringify({ result, drafts }),
    now,
    now
  );

  return { scanId, result, drafts, companyContext: ctx };
}

export function listScanDocuments(db: SqliteDatabase) {
  const rows = db.prepare(`
    SELECT id, file_name, file_hash, status, result_json, voucher_id, created_at, updated_at
    FROM scan_documents
    ORDER BY created_at DESC
    LIMIT 50
  `).all() as any[];

  return rows.map((r) => {
    let parsed: any = null;
    try {
      parsed = JSON.parse(r.result_json);
    } catch {
      parsed = null;
    }
    return {
      id: r.id,
      fileName: r.file_name,
      fileHash: r.file_hash,
      status: r.status,
      voucherId: r.voucher_id,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      result: parsed?.result || null,
      drafts: parsed?.drafts || [],
    };
  });
}

export function markScanDocumentPosted(db: SqliteDatabase, scanId: string, voucherId: string) {
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE scan_documents SET status = 'posted', voucher_id = ?, updated_at = ? WHERE id = ?
  `).run(voucherId, now, scanId);
  return { ok: true };
}

export function saveSupplierTemplateFromCorrection(
  db: SqliteDatabase,
  input: { supplierKey: string; original: any; corrected: any }
) {
  if (!input.supplierKey) return { ok: false };
  const row = db.prepare('SELECT template_json FROM supplier_templates WHERE supplier_key = ?').get(input.supplierKey) as any;
  let existing: SupplierTemplate | undefined;
  if (row?.template_json) {
    try {
      existing = JSON.parse(row.template_json);
    } catch {
      existing = undefined;
    }
  }
  const today = new Date().toISOString().slice(0, 10);
  const updated = learn(existing, input.supplierKey, input.original || {}, input.corrected || {}, today);
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO supplier_templates (supplier_key, template_json, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(supplier_key) DO UPDATE SET template_json = excluded.template_json, updated_at = excluded.updated_at
  `).run(input.supplierKey, JSON.stringify(updated), now);
  return { ok: true, template: updated };
}

function computePeriodBounds(period: string | undefined, asOf: string): { fromDate: string; toDate: string; labelSuffix: string } {
  const p = (period || '').toLowerCase().trim();
  const [yStr, mStr] = asOf.split('-');
  const y = Number(yStr) || 2026;
  const m = Number(mStr) || 1;
  if (p === 'today') {
    return { fromDate: asOf, toDate: asOf, labelSuffix: `today (${asOf})` };
  }
  if (p === 'yesterday') {
    const dt = new Date(Date.UTC(y, m - 1, Number(asOf.slice(8, 10)) - 1));
    const iso = dt.toISOString().slice(0, 10);
    return { fromDate: iso, toDate: iso, labelSuffix: `yesterday (${iso})` };
  }
  if (p === 'this month') {
    const from = `${yStr}-${mStr}-01`;
    return { fromDate: from, toDate: asOf, labelSuffix: 'this month' };
  }
  if (p === 'last month') {
    const prevY = m === 1 ? y - 1 : y;
    const prevM = m === 1 ? 12 : m - 1;
    const lastDay = new Date(Date.UTC(prevY, prevM, 0)).getUTCDate();
    const pmStr = String(prevM).padStart(2, '0');
    return {
      fromDate: `${prevY}-${pmStr}-01`,
      toDate: `${prevY}-${pmStr}-${String(lastDay).padStart(2, '0')}`,
      labelSuffix: 'last month',
    };
  }
  return { fromDate: '1900-01-01', toDate: asOf, labelSuffix: `up to ${asOf}` };
}

export function answerVoiceQuery(
  db: SqliteDatabase,
  input: { intent: string; partyLedgerId?: string; itemQuery?: string; period?: string; count?: number; asOfDate?: string }
): { amountPaise: number; label: string; unitText?: string; rows?: Array<{ name: string; paise: number }> } {
  const asOf = input.asOfDate || new Date().toISOString().slice(0, 10);

  if (input.intent === 'QUERY_CASH_BALANCE' || input.intent === 'QUERY_BANK_BALANCE') {
    const groupMatch = input.intent === 'QUERY_CASH_BALANCE' ? 'Cash-in-Hand' : 'Bank Accounts';
    const row = db.prepare(`
      SELECT COALESCE(SUM(
        (CASE WHEN l.opening_balance_type='Cr' THEN -COALESCE(l.opening_balance_paise, 0) ELSE COALESCE(l.opening_balance_paise, 0) END) +
        COALESCE((SELECT SUM(CASE WHEN ve.type='Dr' THEN ve.amount_paise ELSE -ve.amount_paise END)
                  FROM voucher_entries ve
                  JOIN vouchers v ON ve.voucher_id = v.id
                  WHERE ve.ledger_id = l.id AND v.is_cancelled = 0 AND v.is_optional = 0 AND v.date <= ?), 0)
      ), 0) AS bal
      FROM ledgers l
      JOIN account_groups g ON l.group_id = g.id
      WHERE g.name = ?
    `).get(asOf, groupMatch) as any;
    return { amountPaise: row?.bal || 0, label: groupMatch };
  }

  if (input.intent === 'QUERY_SALES' || input.intent === 'QUERY_PURCHASES') {
    const vType = input.intent === 'QUERY_SALES' ? 'Sales' : 'Purchase';
    const bounds = computePeriodBounds(input.period, asOf);
    const row = db.prepare(`
      SELECT COALESCE(SUM(total_paise), 0) AS tot
      FROM vouchers
      WHERE voucher_type = ? AND is_cancelled = 0 AND is_optional = 0 AND date >= ? AND date <= ?
    `).get(vType, bounds.fromDate, bounds.toDate) as any;
    return { amountPaise: row?.tot || 0, label: `${vType} (${bounds.labelSuffix})` };
  }

  if (input.intent === 'QUERY_TOP_DEBTORS' || input.intent === 'QUERY_TOP_CREDITORS' || input.intent === 'QUERY_OUTSTANDING') {
    const groupTarget = input.intent === 'QUERY_TOP_CREDITORS' ? 'Sundry Creditors' : 'Sundry Debtors';
    const signFlip = input.intent === 'QUERY_TOP_CREDITORS' ? -1 : 1;
    const limit = Math.min(20, Math.max(1, Number(input.count) || 5));
    const rows = db.prepare(`
      SELECT l.name AS name,
        ((CASE WHEN l.opening_balance_type='Cr' THEN -COALESCE(l.opening_balance_paise, 0) ELSE COALESCE(l.opening_balance_paise, 0) END) +
        COALESCE((SELECT SUM(CASE WHEN ve.type='Dr' THEN ve.amount_paise ELSE -ve.amount_paise END)
                  FROM voucher_entries ve
                  JOIN vouchers v ON ve.voucher_id = v.id
                  WHERE ve.ledger_id = l.id AND v.is_cancelled = 0 AND v.is_optional = 0 AND v.date <= ?), 0)) * ? AS bal
      FROM ledgers l
      JOIN account_groups g ON l.group_id = g.id
      WHERE g.name = ? AND COALESCE(l.is_active, 1) = 1
      ORDER BY bal DESC
      LIMIT ?
    `).all(asOf, signFlip, groupTarget, limit) as Array<{ name: string; bal: number }>;
    const positiveRows = rows.filter((r) => (r.bal || 0) > 0).map((r) => ({ name: r.name, paise: r.bal || 0 }));
    const total = positiveRows.reduce((s, r) => s + r.paise, 0);
    return {
      amountPaise: total,
      label: input.intent === 'QUERY_TOP_CREDITORS' ? `Top ${limit} suppliers due` : `Top ${limit} customers owing`,
      rows: positiveRows,
    };
  }

  if (input.intent === 'QUERY_STOCK') {
    const q = `%${(input.itemQuery || '').trim()}%`;
    const item = db.prepare(`
      SELECT si.id, si.name, COALESCE(si.opening_qty_milli, 0) AS open_qty, COALESCE(u.symbol, u.name, 'PCS') AS unit_label
      FROM stock_items si
      LEFT JOIN units u ON si.unit_id = u.id
      WHERE COALESCE(si.is_active, 1) = 1 AND LOWER(si.name) LIKE LOWER(?)
      ORDER BY LENGTH(si.name) ASC
      LIMIT 1
    `).get(q) as any;
    if (!item) {
      throw new Error(`I could not find a stock item matching "${input.itemQuery || ''}".`);
    }
    const mov = db.prepare(`
      SELECT COALESCE(SUM(
        CASE
          WHEN v.voucher_type IN ('Purchase', 'Credit Note') THEN se.qty_milli
          WHEN v.voucher_type IN ('Sales', 'Debit Note') THEN -se.qty_milli
          ELSE 0
        END
      ), 0) AS delta
      FROM stock_entries se
      JOIN vouchers v ON se.voucher_id = v.id
      WHERE se.item_id = ? AND v.is_cancelled = 0 AND v.is_optional = 0 AND v.date <= ?
    `).get(item.id, asOf) as any;
    const closingMilli = (item.open_qty || 0) + (mov?.delta || 0);
    const qtyStr = (closingMilli / 1000).toFixed(closingMilli % 1000 === 0 ? 0 : 3);
    return {
      amountPaise: closingMilli,
      label: `${item.name} stock`,
      unitText: `${qtyStr} ${item.unit_label}`,
    };
  }

  if (input.intent === 'QUERY_GST_PAYABLE') {
    const bounds = computePeriodBounds(input.period || 'this month', asOf);
    const row = db.prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN v.voucher_type IN ('Sales', 'Debit Note') THEN (ve.amount_paise) ELSE 0 END), 0) AS out_tax,
        COALESCE(SUM(CASE WHEN v.voucher_type IN ('Purchase', 'Credit Note') THEN (ve.amount_paise) ELSE 0 END), 0) AS in_tax
      FROM voucher_entries ve
      JOIN vouchers v ON ve.voucher_id = v.id
      JOIN ledgers l ON ve.ledger_id = l.id
      WHERE v.is_cancelled = 0 AND v.is_optional = 0 AND v.date >= ? AND v.date <= ?
        AND LOWER(l.name) GLOB '*[cgis]gst*'
    `).get(bounds.fromDate, bounds.toDate) as any;
    const netPayable = Math.max(0, (row?.out_tax || 0) - (row?.in_tax || 0));
    return { amountPaise: netPayable, label: `Estimated GST payable (${bounds.labelSuffix})` };
  }

  if (input.partyLedgerId) {
    const row = db.prepare(`
      SELECT l.name,
        (CASE WHEN l.opening_balance_type='Cr' THEN -COALESCE(l.opening_balance_paise, 0) ELSE COALESCE(l.opening_balance_paise, 0) END) +
        COALESCE((SELECT SUM(CASE WHEN ve.type='Dr' THEN ve.amount_paise ELSE -ve.amount_paise END)
                  FROM voucher_entries ve
                  JOIN vouchers v ON ve.voucher_id = v.id
                  WHERE ve.ledger_id = l.id AND v.is_cancelled = 0 AND v.is_optional = 0 AND v.date <= ?), 0) AS bal
      FROM ledgers l WHERE l.id = ?
    `).get(asOf, input.partyLedgerId) as any;
    return { amountPaise: row?.bal || 0, label: row?.name || 'Party Balance' };
  }

  return { amountPaise: 0, label: 'Summary' };
}
