import type { SqliteDatabase } from '../db/types';
import { postVoucher } from './postVoucher';

export interface PartnerAllocationBreakdown {
  partnerId: string;
  partnerName: string;
  profitShareBp: number;
  interestRateBp: number;
  capitalBalancePaise: number;
  interestPaise: number;
  remunerationPaise: number;
  profitSharePaise: number;
  totalAllocationPaise: number;
}

export interface AllocationSummary {
  netProfitPaise: number;
  totalInterestPaise: number;
  totalRemunerationPaise: number;
  remainingProfitPaise: number;
  allocations: PartnerAllocationBreakdown[];
}

export interface PostAllocationParams {
  date: string;
  netProfitPaise: number;
  allocations: Array<{
    partnerId: string;
    interestPaise: number;
    remunerationPaise: number;
    profitSharePaise: number;
  }>;
}

/**
 * Pure function: Allocates remaining profit according to basis points (Section 7.4).
 * Any rounding remainder paisa is assigned to the partner with the largest profit share.
 */
export function allocateRemainingProfit(
  distributablePaise: number,
  partners: Array<{ id: string; profit_share_bp: number }>
): Map<string, number> {
  const result = new Map<string, number>();
  if (partners.length === 0 || distributablePaise === 0) {
    for (const p of partners) result.set(p.id, 0);
    return result;
  }

  const isNegative = distributablePaise < 0;
  const absAmount = Math.abs(distributablePaise);

  let allocatedSum = 0;
  for (const p of partners) {
    const share = Math.floor((absAmount * p.profit_share_bp) / 10000);
    result.set(p.id, share);
    allocatedSum += share;
  }

  const remainder = absAmount - allocatedSum;
  if (remainder !== 0) {
    // Find partner with highest profit_share_bp (if tie, first)
    let highestBp = -1;
    let highestPartnerId = partners[0].id;
    for (const p of partners) {
      if (p.profit_share_bp > highestBp) {
        highestBp = p.profit_share_bp;
        highestPartnerId = p.id;
      }
    }
    const current = result.get(highestPartnerId) || 0;
    result.set(highestPartnerId, current + remainder);
  }

  if (isNegative) {
    for (const [id, share] of result.entries()) {
      result.set(id, -share);
    }
  }

  return result;
}

/**
 * Calculates allocations for all partners given net profit and optional overrides.
 */
export function calculatePartnerAllocations(
  db: SqliteDatabase,
  options: {
    netProfitPaise: number;
    interestRatesBp?: Record<string, number>;
    remunerationPaise?: Record<string, number>;
  }
): AllocationSummary {
  const partners = db.prepare('SELECT * FROM partners WHERE is_active = 1 ORDER BY created_at ASC').all() as any[];
  const allocations: PartnerAllocationBreakdown[] = [];

  let totalInterest = 0;
  let totalRemuneration = 0;

  for (const p of partners) {
    // Determine capital balance from Capital A/c ledger entries (Credit - Debit)
    const capLedger = db.prepare("SELECT id FROM ledgers WHERE partner_id = ? AND partner_role = 'CAPITAL' LIMIT 1").get(p.id) as { id: string } | undefined;
    let capBalance = 0;
    if (capLedger) {
      const row = db.prepare(`
        SELECT 
          COALESCE(SUM(CASE WHEN ve.type = 'Cr' THEN ve.amount_paise ELSE -ve.amount_paise END), 0) as balance
        FROM voucher_entries ve
        JOIN vouchers v ON ve.voucher_id = v.id
        WHERE ve.ledger_id = ? AND v.is_cancelled = 0
      `).get(capLedger.id) as { balance: number };
      capBalance = row?.balance || 0;
      // If no voucher balance, fallback to agreed_capital_paise
      if (capBalance === 0 && p.agreed_capital_paise > 0) {
        capBalance = p.agreed_capital_paise;
      }
    } else {
      capBalance = p.agreed_capital_paise || 0;
    }

    const rateBp = options.interestRatesBp?.[p.id] !== undefined ? options.interestRatesBp[p.id] : p.interest_rate_bp;
    const interest = Math.round((capBalance * rateBp) / 10000);
    const remun = options.remunerationPaise?.[p.id] || 0;

    totalInterest += interest;
    totalRemuneration += remun;

    allocations.push({
      partnerId: p.id,
      partnerName: p.name,
      profitShareBp: p.profit_share_bp,
      interestRateBp: rateBp,
      capitalBalancePaise: capBalance,
      interestPaise: interest,
      remunerationPaise: remun,
      profitSharePaise: 0,
      totalAllocationPaise: 0
    });
  }

  const remainingProfit = options.netProfitPaise - totalInterest - totalRemuneration;
  const sharesMap = allocateRemainingProfit(
    remainingProfit,
    partners.map(p => ({ id: p.id, profit_share_bp: p.profit_share_bp }))
  );

  for (const alloc of allocations) {
    alloc.profitSharePaise = sharesMap.get(alloc.partnerId) || 0;
    alloc.totalAllocationPaise = alloc.interestPaise + alloc.remunerationPaise + alloc.profitSharePaise;
  }

  return {
    netProfitPaise: options.netProfitPaise,
    totalInterestPaise: totalInterest,
    totalRemunerationPaise: totalRemuneration,
    remainingProfitPaise: remainingProfit,
    allocations
  };
}

/**
 * Posts balanced Journal vouchers for interest, remuneration, and profit distribution.
 */
export function postProfitAllocationVouchers(
  db: SqliteDatabase,
  params: PostAllocationParams
): { success: boolean; voucherIds: string[] } {
  return db.transaction(() => {
    const voucherIds: string[] = [];

    // Helper to find partner's current ledger
    const getPartnerCurrentLedgerId = (partnerId: string): string => {
      const led = db.prepare("SELECT id FROM ledgers WHERE partner_id = ? AND partner_role = 'CURRENT' LIMIT 1").get(partnerId) as { id: string } | undefined;
      if (!led) throw new Error(`Current Account ledger not found for partner ${partnerId}`);
      return led.id;
    };

    // 1. Post Interest Voucher (if total interest > 0)
    const interestItems = params.allocations.filter(a => a.interestPaise > 0);
    if (interestItems.length > 0) {
      const totalInterest = interestItems.reduce((acc, x) => acc + x.interestPaise, 0);
      const intLedger = db.prepare("SELECT id FROM ledgers WHERE partner_role = 'INTEREST' OR name LIKE 'Interest on Partners%' LIMIT 1").get() as { id: string } | undefined;
      if (!intLedger) throw new Error("Ledger 'Interest on Partners'' Capital' not found.");

      const entries: Array<{ ledgerId: string; type: 'Dr' | 'Cr'; amountPaise: number }> = [
        { ledgerId: intLedger.id, type: 'Dr', amountPaise: totalInterest }
      ];
      for (const item of interestItems) {
        entries.push({
          ledgerId: getPartnerCurrentLedgerId(item.partnerId),
          type: 'Cr',
          amountPaise: item.interestPaise
        });
      }

      const res = postVoucher(db, {
        voucherTypeId: 'vtype_journal',
        voucherType: 'Journal',
        date: params.date,
        narration: "Interest on Partners' Capital for the period",
        totalPaise: totalInterest,
        entries
      });
      if (!res.success || !res.voucherId) throw new Error(res.error || 'Failed to post interest voucher');
      voucherIds.push(res.voucherId);
    }

    // 2. Post Remuneration Voucher (if total remuneration > 0)
    const remunItems = params.allocations.filter(a => a.remunerationPaise > 0);
    if (remunItems.length > 0) {
      const totalRemun = remunItems.reduce((acc, x) => acc + x.remunerationPaise, 0);
      const remunLedger = db.prepare("SELECT id FROM ledgers WHERE partner_role = 'REMUNERATION' OR name LIKE 'Partners'' Remuneration%' LIMIT 1").get() as { id: string } | undefined;
      if (!remunLedger) throw new Error("Ledger 'Partners'' Remuneration' not found.");

      const entries: Array<{ ledgerId: string; type: 'Dr' | 'Cr'; amountPaise: number }> = [
        { ledgerId: remunLedger.id, type: 'Dr', amountPaise: totalRemun }
      ];
      for (const item of remunItems) {
        entries.push({
          ledgerId: getPartnerCurrentLedgerId(item.partnerId),
          type: 'Cr',
          amountPaise: item.remunerationPaise
        });
      }

      const res = postVoucher(db, {
        voucherTypeId: 'vtype_journal',
        voucherType: 'Journal',
        date: params.date,
        narration: "Partners' Remuneration for the period",
        totalPaise: totalRemun,
        entries
      });
      if (!res.success || !res.voucherId) throw new Error(res.error || 'Failed to post remuneration voucher');
      voucherIds.push(res.voucherId);
    }

    // 3. Post Profit / Loss Distribution Voucher
    const totalRemaining = params.allocations.reduce((acc, x) => acc + x.profitSharePaise, 0);
    if (totalRemaining !== 0) {
      const appropLedger = db.prepare("SELECT id FROM ledgers WHERE name LIKE 'Profit & Loss Appropriation%' OR name = 'Profit & Loss A/c' LIMIT 1").get() as { id: string } | undefined;
      if (!appropLedger) throw new Error("Ledger 'Profit & Loss Appropriation A/c' not found.");

      const entries: Array<{ ledgerId: string; type: 'Dr' | 'Cr'; amountPaise: number }> = [];

      if (totalRemaining > 0) {
        entries.push({ ledgerId: appropLedger.id, type: 'Dr', amountPaise: totalRemaining });
        for (const item of params.allocations) {
          if (item.profitSharePaise > 0) {
            entries.push({
              ledgerId: getPartnerCurrentLedgerId(item.partnerId),
              type: 'Cr',
              amountPaise: item.profitSharePaise
            });
          }
        }
      } else {
        const absLoss = Math.abs(totalRemaining);
        entries.push({ ledgerId: appropLedger.id, type: 'Cr', amountPaise: absLoss });
        for (const item of params.allocations) {
          if (item.profitSharePaise < 0) {
            entries.push({
              ledgerId: getPartnerCurrentLedgerId(item.partnerId),
              type: 'Dr',
              amountPaise: Math.abs(item.profitSharePaise)
            });
          }
        }
      }

      const res = postVoucher(db, {
        voucherTypeId: 'vtype_journal',
        voucherType: 'Journal',
        date: params.date,
        narration: totalRemaining > 0 ? "Transfer of profit share to Partners' Current Accounts" : "Transfer of loss share to Partners' Current Accounts",
        totalPaise: Math.abs(totalRemaining),
        entries
      });
      if (!res.success || !res.voucherId) throw new Error(res.error || 'Failed to post profit allocation voucher');
      voucherIds.push(res.voucherId);
    }

    return { success: true, voucherIds };
  })();
}
