import type { GstHeadAmounts } from '../../../src/shared/gstBatch2Types';
import type { PostVoucherInput } from '../types';

export interface ItcReversalLedgerMapping {
  expenseLedgerId: string;
  expenseLedgerName?: string;
  inputIgstLedgerId: string;
  inputIgstLedgerName?: string;
  inputCgstLedgerId: string;
  inputCgstLedgerName?: string;
  inputSgstLedgerId: string;
  inputSgstLedgerName?: string;
  inputCessLedgerId?: string;
  inputCessLedgerName?: string;
}

export function validateItcLedgerMapping(
  mapping: Partial<ItcReversalLedgerMapping> | null | undefined,
  reversal: GstHeadAmounts
): { valid: boolean; missingFields: string[] } {
  const missing: string[] = [];
  if (!mapping?.expenseLedgerId?.trim()) missing.push('ITC Reversal Expense Ledger');
  if (reversal.igstPaise > 0 && !mapping?.inputIgstLedgerId?.trim()) missing.push('Input IGST Ledger');
  if (reversal.cgstPaise > 0 && !mapping?.inputCgstLedgerId?.trim()) missing.push('Input CGST Ledger');
  if (reversal.sgstPaise > 0 && !mapping?.inputSgstLedgerId?.trim()) missing.push('Input SGST Ledger');
  if (reversal.cessPaise > 0 && !mapping?.inputCessLedgerId?.trim()) missing.push('Input Cess Ledger');
  return { valid: missing.length === 0, missingFields: missing };
}

export function buildItcReversalVoucherInput(params: {
  period: string;
  dateIso: string;
  ruleCode: string;
  reversal: GstHeadAmounts;
  mapping: ItcReversalLedgerMapping;
  narration: string;
  performedBy: string;
}): PostVoucherInput {
  const { reversal, mapping } = params;
  const total =
    Math.round(reversal.igstPaise || 0) +
    Math.round(reversal.cgstPaise || 0) +
    Math.round(reversal.sgstPaise || 0) +
    Math.round(reversal.cessPaise || 0);

  if (total <= 0) {
    throw new Error('Reversal amount is zero - nothing to post.');
  }
  const check = validateItcLedgerMapping(mapping, reversal);
  if (!check.valid) {
    throw new Error(`Missing required ITC ledger mapping: ${check.missingFields.join(', ')}.`);
  }

  const entries: PostVoucherInput['entries'] = [
    {
      ledgerId: mapping.expenseLedgerId,
      type: 'Dr',
      amountPaise: total,
      narration: params.narration,
    },
  ];

  if (reversal.igstPaise > 0) {
    entries.push({
      ledgerId: mapping.inputIgstLedgerId,
      type: 'Cr',
      amountPaise: Math.round(reversal.igstPaise),
    });
  }
  if (reversal.cgstPaise > 0) {
    entries.push({
      ledgerId: mapping.inputCgstLedgerId,
      type: 'Cr',
      amountPaise: Math.round(reversal.cgstPaise),
    });
  }
  if (reversal.sgstPaise > 0) {
    entries.push({
      ledgerId: mapping.inputSgstLedgerId,
      type: 'Cr',
      amountPaise: Math.round(reversal.sgstPaise),
    });
  }
  if (reversal.cessPaise > 0 && mapping.inputCessLedgerId) {
    entries.push({
      ledgerId: mapping.inputCessLedgerId,
      type: 'Cr',
      amountPaise: Math.round(reversal.cessPaise),
    });
  }

  return {
    voucherTypeId: 'journal',
    voucherType: 'Journal',
    date: params.dateIso,
    referenceNo: `ITC-REV-${params.period}-${params.ruleCode}`,
    narration: params.narration,
    entries,
    performedBy: params.performedBy,
  };
}
