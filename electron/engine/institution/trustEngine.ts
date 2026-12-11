import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';

export interface StudentDcbRow {
  id: string;
  admissionNo: string;
  name: string;
  className: string;
  demandPaise: number;
  concessionPaise: number;
  collectedPaise: number;
  balancePaise: number;
}

export interface ClassDcbRow {
  className: string;
  studentCount: number;
  totalDemandPaise: number;
  totalCollectedPaise: number;
  totalBalancePaise: number;
}

export function saveStudentDcb(
  db: SqliteDatabase,
  input: {
    id?: string;
    admissionNo: string;
    name: string;
    className: string;
    demandPaise: number;
    concessionPaise?: number;
  }
): StudentDcbRow {
  const adm = input.admissionNo.trim();
  const nm = input.name.trim();
  const cls = input.className.trim();
  if (!adm || !nm || !cls) throw new Error('Admission No, Student Name, and Class are required.');

  const id = input.id || `stu_${crypto.randomUUID()}`;
  const demand = Math.max(0, Math.round(input.demandPaise));
  const conc = Math.min(demand, Math.max(0, Math.round(input.concessionPaise || 0)));

  return withAudit({
    db,
    entityType: 'INSTITUTION_STUDENT',
    entityId: id,
    action: 'CREATE',
    loadBefore: () => db.prepare('SELECT * FROM institution_students WHERE id = ? OR admission_no = ?').get(id, adm),
    operation: () => {
      db.prepare(`
        INSERT INTO institution_students (id, admission_no, name, class_name, demand_paise, concession_paise, collected_paise)
        VALUES (?, ?, ?, ?, ?, ?, 0)
        ON CONFLICT(admission_no) DO UPDATE SET
          name = excluded.name,
          class_name = excluded.class_name,
          demand_paise = excluded.demand_paise,
          concession_paise = excluded.concession_paise,
          updated_at = CURRENT_TIMESTAMP
      `).run(id, adm, nm, cls, demand, conc);

      const row = db.prepare('SELECT * FROM institution_students WHERE admission_no = ?').get(adm) as any;
      return {
        id: row.id,
        admissionNo: row.admission_no,
        name: row.name,
        className: row.class_name,
        demandPaise: row.demand_paise,
        concessionPaise: row.concession_paise,
        collectedPaise: row.collected_paise,
        balancePaise: Math.max(0, row.demand_paise - row.concession_paise - row.collected_paise)
      };
    },
    loadAfter: (res) => res
  });
}

export function getDcbRegister(db: SqliteDatabase): { students: StudentDcbRow[]; classes: ClassDcbRow[] } {
  const rows = db.prepare('SELECT * FROM institution_students ORDER BY class_name ASC, name ASC').all() as any[];
  const students: StudentDcbRow[] = rows.map((r) => ({
    id: r.id,
    admissionNo: r.admission_no,
    name: r.name,
    className: r.class_name,
    demandPaise: r.demand_paise,
    concessionPaise: r.concession_paise,
    collectedPaise: r.collected_paise,
    balancePaise: Math.max(0, r.demand_paise - r.concession_paise - r.collected_paise)
  }));

  const classMap = new Map<string, ClassDcbRow>();
  for (const s of students) {
    const netDemand = Math.max(0, s.demandPaise - s.concessionPaise);
    const cur = classMap.get(s.className) || {
      className: s.className,
      studentCount: 0,
      totalDemandPaise: 0,
      totalCollectedPaise: 0,
      totalBalancePaise: 0
    };
    cur.studentCount += 1;
    cur.totalDemandPaise += netDemand;
    cur.totalCollectedPaise += s.collectedPaise;
    cur.totalBalancePaise += s.balancePaise;
    classMap.set(s.className, cur);
  }

  return { students, classes: Array.from(classMap.values()) };
}

export function collectStudentFee(
  db: SqliteDatabase,
  input: { studentId: string; paymentMode: string; amountPaise: number; receiptDate?: string }
): { receiptNo: string; student: StudentDcbRow } {
  const amt = Math.round(input.amountPaise);
  if (amt <= 0) throw new Error('Fee receipt amount must be greater than zero.');
  const date = input.receiptDate || new Date().toISOString().slice(0, 10);

  return withAudit({
    db,
    entityType: 'INSTITUTION_FEE_RECEIPT',
    entityId: input.studentId,
    action: 'CREATE',
    loadBefore: () => db.prepare('SELECT * FROM institution_students WHERE id = ?').get(input.studentId),
    operation: () => {
      const stu = db.prepare('SELECT * FROM institution_students WHERE id = ?').get(input.studentId) as any;
      if (!stu) throw new Error('Student not found.');
      const countRow = db.prepare('SELECT COUNT(*) as cnt FROM institution_fee_receipts').get() as { cnt: number };
      const receiptNo = `FEE-${String((countRow?.cnt || 0) + 1).padStart(4, '0')}`;

      db.prepare(`
        INSERT INTO institution_fee_receipts (id, student_id, receipt_no, receipt_date, payment_mode, amount_paise)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(`frec_${crypto.randomUUID()}`, stu.id, receiptNo, date, input.paymentMode || 'Bank Transfer', amt);

      db.prepare(`
        UPDATE institution_students SET collected_paise = collected_paise + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
      `).run(amt, stu.id);

      const updated = db.prepare('SELECT * FROM institution_students WHERE id = ?').get(stu.id) as any;
      return {
        receiptNo,
        student: {
          id: updated.id,
          admissionNo: updated.admission_no,
          name: updated.name,
          className: updated.class_name,
          demandPaise: updated.demand_paise,
          concessionPaise: updated.concession_paise,
          collectedPaise: updated.collected_paise,
          balancePaise: Math.max(0, updated.demand_paise - updated.concession_paise - updated.collected_paise)
        }
      };
    },
    loadAfter: (res) => res
  });
}
