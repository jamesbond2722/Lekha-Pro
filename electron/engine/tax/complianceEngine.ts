import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';

export interface ComplianceDueItem {
  id: string;
  category: 'GST' | 'TDS' | 'INCOME_TAX' | 'TRUST' | 'ROC';
  title: string;
  period: string;
  dueDate: string;
  description: string;
  status: 'PENDING' | 'FILED' | 'OVERDUE';
  filedOn?: string;
  ackNumber?: string;
}

const FY_MONTHS = [
  { label: 'Apr', monthOffset: 0 },
  { label: 'May', monthOffset: 1 },
  { label: 'Jun', monthOffset: 2 },
  { label: 'Jul', monthOffset: 3 },
  { label: 'Aug', monthOffset: 4 },
  { label: 'Sep', monthOffset: 5 },
  { label: 'Oct', monthOffset: 6 },
  { label: 'Nov', monthOffset: 7 },
  { label: 'Dec', monthOffset: 8 },
  { label: 'Jan', monthOffset: 9 },
  { label: 'Feb', monthOffset: 10 },
  { label: 'Mar', monthOffset: 11 }
];

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function nextMonthDueDate(startYear: number, monthOffset: number, day: number): string {
  const zeroBased = 3 + monthOffset + 1; // April=3, +1 for next month
  const y = startYear + Math.floor(zeroBased / 12);
  const m = (zeroBased % 12) + 1;
  return `${y}-${pad2(m)}-${pad2(day)}`;
}

export function buildFyComplianceSchedule(startYear: number): ComplianceDueItem[] {
  const items: ComplianceDueItem[] = [];
  const tdsActLabel = startYear >= 2026 ? 'Sec 393(1) / Sec 194C-194Q' : 'Sec 194C/194J/194I/194H';
  const advActLabel = startYear >= 2026 ? 'Sec 403-405 / Sec 211' : 'Sec 211';
  for (const m of FY_MONTHS) {
    const calYear = m.monthOffset < 9 ? startYear : startYear + 1;
    const period = `${m.label} ${calYear}`;
    items.push(
      { id: `tds_281_${startYear}_${m.label}`, category: 'TDS', title: 'TDS / TCS Challan 281 Deposit', period, dueDate: nextMonthDueDate(startYear, m.monthOffset, 7), description: `Deposit monthly TDS deducted under ${tdsActLabel}`, status: 'PENDING' },
      { id: `gstr1_${startYear}_${m.label}`, category: 'GST', title: 'GSTR-1 Outward Supplies Return', period, dueDate: nextMonthDueDate(startYear, m.monthOffset, 11), description: 'Monthly B2B, B2C and HSN outward tax statement', status: 'PENDING' },
      { id: `gstr3b_${startYear}_${m.label}`, category: 'GST', title: 'GSTR-3B Summary & Tax Payment', period, dueDate: nextMonthDueDate(startYear, m.monthOffset, 20), description: 'Monthly summary return and ITC offset payment', status: 'PENDING' }
    );
  }
  const fyShort = `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`;
  items.push(
    { id: `adv_tax_q1_${startYear}`, category: 'INCOME_TAX', title: 'Advance Tax — 1st Instalment (15%)', period: `Q1 FY ${fyShort}`, dueDate: `${startYear}-06-15`, description: `${advActLabel} first advance tax instalment`, status: 'PENDING' },
    { id: `tds_26q_q1_${startYear}`, category: 'TDS', title: 'Form 26Q Quarterly Statement', period: `Q1 FY ${fyShort}`, dueDate: `${startYear}-07-31`, description: `Quarterly non-salary TDS return (${tdsActLabel})`, status: 'PENDING' },
    { id: `adv_tax_q2_${startYear}`, category: 'INCOME_TAX', title: 'Advance Tax — 2nd Instalment (45%)', period: `Q2 FY ${fyShort}`, dueDate: `${startYear}-09-15`, description: `${advActLabel} second cumulative instalment`, status: 'PENDING' },
    { id: `tds_26q_q2_${startYear}`, category: 'TDS', title: 'Form 26Q Quarterly Statement', period: `Q2 FY ${fyShort}`, dueDate: `${startYear}-10-31`, description: `Quarterly non-salary TDS return (${tdsActLabel})`, status: 'PENDING' },
    { id: `adv_tax_q3_${startYear}`, category: 'INCOME_TAX', title: 'Advance Tax — 3rd Instalment (75%)', period: `Q3 FY ${fyShort}`, dueDate: `${startYear}-12-15`, description: `${advActLabel} third cumulative instalment`, status: 'PENDING' },
    { id: `tds_26q_q3_${startYear}`, category: 'TDS', title: 'Form 26Q Quarterly Statement', period: `Q3 FY ${fyShort}`, dueDate: `${startYear + 1}-01-31`, description: `Quarterly non-salary TDS return (${tdsActLabel})`, status: 'PENDING' },
    { id: `adv_tax_q4_${startYear}`, category: 'INCOME_TAX', title: 'Advance Tax — 4th Instalment (100%)', period: `Q4 FY ${fyShort}`, dueDate: `${startYear + 1}-03-15`, description: `${advActLabel} final advance tax instalment`, status: 'PENDING' },
    { id: `tds_26q_q4_${startYear}`, category: 'TDS', title: 'Form 26Q Quarterly Statement', period: `Q4 FY ${fyShort}`, dueDate: `${startYear + 1}-05-31`, description: 'Final quarter TDS statement', status: 'PENDING' },
    { id: `itr_annual_${startYear}`, category: 'INCOME_TAX', title: 'Income Tax Return (ITR) Filing', period: `FY ${fyShort}`, dueDate: `${startYear + 1}-07-31`, description: 'Annual return (non-audit assessee; Oct 31 if audit applies)', status: 'PENDING' }
  );
  return items.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export function getComplianceCalendar(
  db: SqliteDatabase,
  opts: { fyStartYear?: number; asOfDate?: string }
): ComplianceDueItem[] {
  const year = opts.fyStartYear || Number((opts.asOfDate || new Date().toISOString()).slice(0, 4));
  const today = opts.asOfDate || new Date().toISOString().slice(0, 10);
  const schedule = buildFyComplianceSchedule(year);
  const savedRows = db.prepare('SELECT * FROM compliance_filings').all() as any[];
  const savedMap = new Map<string, any>(savedRows.map((r) => [r.id, r]));

  return schedule.map((item) => {
    const saved = savedMap.get(item.id);
    if (saved && saved.status === 'FILED') {
      return { ...item, status: 'FILED', filedOn: saved.filed_on || undefined, ackNumber: saved.ack_number || undefined };
    }
    return { ...item, status: item.dueDate < today ? 'OVERDUE' : 'PENDING' };
  });
}

export function markComplianceFiled(
  db: SqliteDatabase,
  input: {
    id: string;
    category: ComplianceDueItem['category'];
    title: string;
    period: string;
    dueDate: string;
    filedOn: string;
    ackNumber?: string;
    context?: any;
  }
) {
  const now = new Date().toISOString();
  return withAudit({
    db,
    entityType: 'compliance_filing',
    entityId: input.id,
    action: 'CREATE',
    loadBefore: () => db.prepare('SELECT * FROM compliance_filings WHERE id = ?').get(input.id),
    operation: () => {
      db.prepare(`
        INSERT INTO compliance_filings (id, category, title, period, due_date, status, filed_on, ack_number, updated_at)
        VALUES (?, ?, ?, ?, ?, 'FILED', ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET status='FILED', filed_on=excluded.filed_on, ack_number=excluded.ack_number, updated_at=excluded.updated_at
      `).run(input.id, input.category, input.title, input.period, input.dueDate, input.filedOn, input.ackNumber || null, now);
      return db.prepare('SELECT * FROM compliance_filings WHERE id = ?').get(input.id);
    },
    loadAfter: (res) => res,
    context: input.context
  });
}
