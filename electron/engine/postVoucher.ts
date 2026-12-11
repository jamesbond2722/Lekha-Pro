import * as crypto from 'crypto';
import type { SqliteDatabase } from '../db/types';
import { withAudit } from './audit/withAudit';
import { cancelVoucher, hasEditLogTable, loadVoucherAuditSnapshot } from './cancelVoucher';
import { assertVoucherNotLocked } from './lockDates';
import { allocateNextVoucherNumber } from './voucherSeries';
import { getVoucherTypeConfig } from './vouchers/voucherMatrix';
import {
  insertVoucherHeader,
  insertVoucherEntriesAndDimensions,
  insertVoucherStockMovements
} from './vouchers/voucherInserters';
import { recordTdsDeduction } from './tax/tdsCalculationEngine';
import { recordVoucherGstLines, classifySupplyType } from './gst/voucherGstEngine';
import { attributeHeaderTaxToLines } from './gst/voucherGstAttribution';
import type { PostVoucherInput, PostVoucherResult } from './types';

export { cancelVoucher };

export function postVoucher(
  db: SqliteDatabase,
  input: PostVoucherInput
): PostVoucherResult {
  try {
    const postTransaction = db.transaction(() => {
      const vTypeConfig = getVoucherTypeConfig(input.voucherType);

      // 1. Double-Entry Validation: Total Dr == Total Cr (Rule 5)
      // Only enforced if voucher affects accounts
      let totalDr = 0;
      let totalCr = 0;

      if (vTypeConfig.affects_accounts && !input.isOptional) {
        if (!input.entries || input.entries.length < 2) {
          throw new Error('A voucher affecting accounts must contain at least one Debit and one Credit entry.');
        }

        for (const entry of input.entries) {
          const amt = Math.round(entry.amountPaise || 0);
          if (amt <= 0) {
            throw new Error('Voucher entry amount must be a positive integer in paise.');
          }
          if (entry.type === 'Dr') {
            totalDr += amt;
          } else if (entry.type === 'Cr') {
            totalCr += amt;
          } else {
            throw new Error(`Invalid entry type "${entry.type}". Must be "Dr" or "Cr".`);
          }
        }

        if (totalDr !== totalCr) {
          throw new Error(
            `Double-entry balance check failed: Total Debit (${totalDr} paise) != Total Credit (${totalCr} paise). Difference: ${Math.abs(totalDr - totalCr)} paise.`
          );
        }
      }

      // Check if updating an existing voucher: cancelled vouchers cannot be edited!
      const voucherId = input.id || `vch_${crypto.randomUUID()}`;
      const existing = db.prepare('SELECT is_cancelled, voucher_number FROM vouchers WHERE id = ?').get(voucherId) as { is_cancelled: number; voucher_number: string } | undefined;

      if (existing && existing.is_cancelled === 1) {
        throw new Error('Cancelled vouchers are immutable and cannot be edited.');
      }

      // Period Lock Date Enforcement (Task 6.6)
      assertVoucherNotLocked(db, {
        voucherDate: input.date,
        voucherTypeId: input.voucherTypeId,
        voucherType: input.voucherType,
        voucherId,
        overridePassword: input.overridePassword,
        overrideReason: input.overrideReason,
        userId: input.performedBy
      });

      // Ensure voucher_type exists in voucher_types table
      let vType = db.prepare('SELECT * FROM voucher_types WHERE id = ? OR name = ?').get(input.voucherTypeId ?? null, input.voucherType) as any;
      if (!vType) {
        const newTypeId = input.voucherTypeId || `vtype_${input.voucherType.toLowerCase().replace(/\s+/g, '_')}`;
        db.prepare(`
          INSERT INTO voucher_types (id, name, category, numbering_method, next_number, is_default, affects_stock, affects_accounts, is_order)
          VALUES (?, ?, ?, 'Auto', 1, 1, ?, ?, ?)
        `).run(
          newTypeId, input.voucherType, vTypeConfig.category,
          vTypeConfig.affects_stock ? 1 : 0, vTypeConfig.affects_accounts ? 1 : 0, vTypeConfig.is_order ? 1 : 0
        );
        vType = { id: newTypeId };
      }

      // Allocate sequential voucher number from series
      let assignedNumber = input.voucherNumber;

      if (existing) {
        const reqNum = input.voucherNumber?.trim();
        if (input.preserveRequestedNumber && reqNum && reqNum !== existing.voucher_number) {
          const dupNum = db
            .prepare('SELECT id FROM vouchers WHERE voucher_type = ? AND voucher_number = ? AND id != ? LIMIT 1')
            .get(input.voucherType, reqNum, voucherId);
          if (dupNum) {
            throw new Error(`Voucher number "${reqNum}" is already used on another ${input.voucherType} voucher.`);
          }
          assignedNumber = reqNum;
        } else {
          assignedNumber = existing.voucher_number;
        }
      } else {
        const alloc = allocateNextVoucherNumber(db, {
          voucherType: input.voucherType,
          voucherDate: input.date,
          seriesId: input.seriesId,
          requestedNumber: input.voucherNumber,
          preserveRequestedNumber: input.preserveRequestedNumber
        });
        assignedNumber = alloc.voucherNumber;
        if (!input.seriesId && alloc.seriesId) input.seriesId = alloc.seriesId;
      }

      const executeWrite = () => {
        const totalPaise = insertVoucherHeader(db, input, voucherId, assignedNumber, vTypeConfig, !!existing, vType.id, totalDr);
        insertVoucherEntriesAndDimensions(db, voucherId, input.date, input);
        insertVoucherStockMovements(db, voucherId, input.date, input);

        // Auto-record GST line items for GST-bearing regular vouchers
        const GST_VOUCHER_TYPES = new Set(['Sales', 'Purchase', 'Credit Note', 'Debit Note', 'Sales Return', 'Purchase Return']);
        if (GST_VOUCHER_TYPES.has(input.voucherType) && !input.isOptional) {
          const partyMeta = input.partyLedgerId
            ? (db.prepare('SELECT gstin FROM ledgers WHERE id = ?').get(input.partyLedgerId) as { gstin?: string | null } | undefined)
            : undefined;
          const supplyType = classifySupplyType({
            partyGstin: partyMeta?.gstin,
            isInterState: Boolean(input.isInterState),
            invoiceValuePaise: totalPaise,
            isRcm: Boolean(input.isRcm)
          });
          if (input.stockMovements && input.stockMovements.length > 0) {
            const hsnRows = db.prepare('SELECT id, hsn_code FROM stock_items').all() as Array<{ id: string; hsn_code: string }>;
            const hsnMap = new Map(hsnRows.map((r) => [r.id, r.hsn_code]));
            const itemLines = input.stockMovements.map((sm, i) => {
              const rateBp = Math.round((sm.gstRatePercent || 0) * 100);
              return {
                lineNo: i + 1,
                hsn: hsnMap.get(sm.itemId) || '9999',
                taxable_paise: Math.round(sm.amountPaise || 0),
                rate_bp: rateBp,
                cgst_paise: Math.round(sm.cgstPaise || 0),
                sgst_paise: Math.round(sm.sgstPaise || 0),
                igst_paise: Math.round(sm.igstPaise || 0),
                supply_type: rateBp === 0 && !input.isRcm ? 'NIL' : supplyType
              };
            });
            const chargeLines = ((input as any).charges || [])
              .filter((c: any) => Math.round(c.amountPaise || 0) !== 0)
              .map((c: any, idx: number) => {
                const cAmt = Math.round(c.amountPaise || 0);
                const cRateBp = c.isGstApplicable ? Math.round((c.gstRatePercent || 0) * 100) : 0;
                const cTax = cRateBp > 0 ? Math.round((cAmt * cRateBp) / 10000) : 0;
                const halfTax = Math.floor(cTax / 2);
                return {
                  lineNo: itemLines.length + idx + 1,
                  hsn: '9965',
                  taxable_paise: cAmt,
                  rate_bp: cRateBp,
                  cgst_paise: input.isInterState ? 0 : halfTax,
                  sgst_paise: input.isInterState ? 0 : cTax - halfTax,
                  igst_paise: input.isInterState ? cTax : 0,
                  supply_type: cRateBp === 0 && !input.isRcm ? 'NIL' : supplyType
                };
              });
            const rawLines = [...itemLines, ...chargeLines];
            const attributed = attributeHeaderTaxToLines(
              rawLines,
              {
                cgstPaise: input.cgstPaise || 0,
                sgstPaise: input.sgstPaise || 0,
                igstPaise: input.igstPaise || 0
              },
              supplyType
            );
            recordVoucherGstLines(
              db,
              voucherId,
              attributed.map((l) => ({
                lineNo: l.lineNo!,
                hsn: l.hsn!,
                taxablePaise: l.taxable_paise,
                rateBp: l.rate_bp,
                cgstPaise: l.cgst_paise,
                sgstPaise: l.sgst_paise,
                igstPaise: l.igst_paise,
                supplyType: (l.supply_type as any) || supplyType
              }))
            );
          } else {
            const sub = Math.round(input.subtotalPaise || 0);
            const cgst = Math.round(input.cgstPaise || 0);
            const sgst = Math.round(input.sgstPaise || 0);
            const igst = Math.round(input.igstPaise || 0);
            if (sub > 0 || cgst > 0 || sgst > 0 || igst > 0) {
              const totTax = cgst + sgst + igst;
              const rateBp = sub > 0 && totTax > 0 ? Math.round((totTax * 10000) / sub) : 0;
              recordVoucherGstLines(db, voucherId, [{
                lineNo: 1,
                hsn: '9999',
                taxablePaise: sub,
                rateBp,
                cgstPaise: cgst,
                sgstPaise: sgst,
                igstPaise: igst,
                supplyType: totTax === 0 && !input.isRcm ? 'NIL' : supplyType
              }]);
            }
          }
        }

        // Record or refresh statutory TDS deduction atomically with this voucher
        if (existing) {
          db.prepare('UPDATE tds_deductions SET is_cancelled = 1 WHERE voucher_id = ? AND is_cancelled = 0').run(voucherId);
        }
        if (input.tdsDeduction && input.tdsDeduction.tdsPaise > 0 && !input.isOptional) {
          recordTdsDeduction(db, {
            voucherId,
            partyId: input.tdsDeduction.partyId,
            sectionCode: input.tdsDeduction.sectionCode,
            basePaise: Math.round(input.tdsDeduction.basePaise),
            rateBp: Math.round(input.tdsDeduction.rateBp),
            tdsPaise: Math.round(input.tdsDeduction.tdsPaise),
            deductedOn: input.date,
            certNo: input.tdsDeduction.certNo,
            context: { userId: input.performedBy || 'User' }
          });
        }

        // Append Audit Log Entry (Rule 9)
        const auditId = `audit_${crypto.randomUUID()}`;
        db.prepare(`
          INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by, created_at)
          VALUES (?, 'voucher', ?, ?, ?, ?, CURRENT_TIMESTAMP)
        `).run(
          auditId,
          voucherId,
          existing ? 'update' : 'create',
          JSON.stringify({
            voucherNumber: assignedNumber,
            voucherType: input.voucherType,
            totalPaise,
            date: input.date
          }),
          input.performedBy || 'User'
        );

        // Update FTS5 Search Index (Task 6.13)
        try {
          db.prepare('DELETE FROM search_index WHERE ref_id = ?').run(voucherId);
          db.prepare(`
            INSERT INTO search_index (kind, ref_id, title, subtitle, search_text)
            VALUES ('voucher', ?, ?, ?, ?)
          `).run(
            voucherId,
            assignedNumber,
            `${input.voucherType} • ${input.date}`,
            `${assignedNumber} ${input.voucherType} ${input.narration || ''} ${input.referenceNo || ''}`
          );
        } catch (idxErr) {
          console.warn('[postVoucher] FTS5 search index update failed:', idxErr instanceof Error ? idxErr.message : String(idxErr));
        }

        return {
          success: true,
          voucherId,
          voucherNumber: assignedNumber
        };
      };

      if (hasEditLogTable(db)) {
        return withAudit({
          db,
          entityType: 'voucher',
          entityId: voucherId,
          action: existing ? 'ALTER' : 'CREATE',
          loadBefore: () => (existing ? loadVoucherAuditSnapshot(db, voucherId) : null),
          operation: executeWrite,
          loadAfter: () => loadVoucherAuditSnapshot(db, voucherId),
          context: {
            userId: input.performedBy || 'User',
            reason: input.overrideReason || (existing ? `Updated ${input.voucherType} #${assignedNumber}` : `Created ${input.voucherType} #${assignedNumber}`)
          }
        });
      }

      return executeWrite();
    });

    return postTransaction();
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || 'Failed to post voucher'
    };
  }
}
