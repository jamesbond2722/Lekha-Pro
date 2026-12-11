/**
 * LekhaPro: Phase 20 Engine Tests (School DCB, Trust Funds & Sec 133 / 80G Donations)
 */
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { executeDomainQuery } from '../electron/db/queries/domainQueryRouter';

describe('Phase 20: School DCB, Fund Accounting & Sec 133 (80G) Donations', () => {
  let db: SqliteDatabase;

  beforeEach(() => {
    db = new Database(':memory:') as unknown as SqliteDatabase;
    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    runMigrations(db, ':memory:', migrationsDir);
  });

  it('20.1: Persists student fee demands, concessions & collections via domain router', () => {
    const stu = executeDomainQuery(db, 'inst:saveStudent', {
      admissionNo: 'ADM-101',
      name: 'Rohan Kulkarni',
      className: 'Grade 8',
      demandPaise: 5000000,
      concessionPaise: 500000
    });
    expect(stu.balancePaise).toBe(4500000);

    const rec = executeDomainQuery(db, 'inst:collectFee', {
      studentId: stu.id,
      paymentMode: 'Bank Transfer / UPI',
      amountPaise: 2000000,
      receiptDate: '2026-05-10'
    });
    expect(rec.receiptNo).toBe('FEE-0001');
    expect(rec.student.balancePaise).toBe(2500000);

    const dcb = executeDomainQuery(db, 'inst:getDcb');
    expect(dcb.classes).toHaveLength(1);
    expect(dcb.classes[0].totalDemandPaise).toBe(4500000);
    expect(dcb.classes[0].totalCollectedPaise).toBe(2000000);
    expect(dcb.classes[0].totalBalancePaise).toBe(2500000);
  });

  it('20.2: Tracks earmarked/grant funds & Sec 133 (80G) donations with Form 10BD', () => {
    const fund = executeDomainQuery(db, 'inst:saveFund', {
      name: 'Science Lab Fund',
      fundType: 'EARMARKED',
      openingBalancePaise: 1000000
    });
    expect(fund.closingBalancePaise).toBe(1000000);

    expect(() =>
      executeDomainQuery(db, 'inst:recordDonation', {
        donorName: 'Invalid PAN Donor',
        donorPan: 'BADPAN',
        amountPaise: 500000
      })
    ).toThrow(/Invalid donor PAN/);

    const don = executeDomainQuery(db, 'inst:recordDonation', {
      donorName: 'Patel Philanthropy',
      donorPan: 'ABCDE1234F',
      sectionCode: 'Sec 133 (80G)',
      fundId: fund.id,
      amountPaise: 2500000
    });
    expect(don.receiptNo).toBe('DON-0001');
    expect(don.form10bdReported).toBe(false);

    executeDomainQuery(db, 'inst:moveFund', { fundId: fund.id, kind: 'UTILIZED', amountPaise: 500000 });
    const updatedFunds = executeDomainQuery(db, 'inst:listFunds');
    expect(updatedFunds[0].closingBalancePaise).toBe(3000000);

    executeDomainQuery(db, 'inst:mark10bd', { id: don.id });
    const list = executeDomainQuery(db, 'inst:listDonations');
    expect(list[0].form10bdReported).toBe(true);
  });
});
