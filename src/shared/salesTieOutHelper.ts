/**
 * Phase P6: Day Book Gross Sales vs P&L Net Sales Reconciliation Helper.
 * Never alters or "fixes" books silently — clearly explains why Day Book Sales
 * (gross invoice totals including GST, round-off, and before credit notes)
 * differs from Profit & Loss Sales (net taxable revenue).
 * All money values are integer paise.
 */

export interface SalesTieOutVoucherLike {
  date?: string;
  voucherType?: string;
  isCancelled?: boolean;
  totalAmountPaise?: number;
  entries?: Array<{
    ledgerName?: string;
    groupName?: string;
    type?: 'Dr' | 'Cr';
    amountPaise?: number;
  }>;
}

export interface SalesTieOutBreakdown {
  dayBookGrossSalesPaise: number;
  outputGstInSalesPaise: number;
  creditNotesTaxablePaise: number;
  roundOffAndChargesNetPaise: number;
  reconciledNetSalesPaise: number;
  pnlSalesPaise: number;
  unexplainedDiffPaise: number;
  salesVoucherCount: number;
  creditNoteCount: number;
}

const GST_LEDGER_RE = /(cgst|sgst|igst|utgst|cess|gst)/i;
const ROUNDOFF_RE = /round\s*-?\s*off|freight|packing|delivery|discount|charge/i;

export function computeDayBookVsPnlSalesTieOut(
  vouchers: SalesTieOutVoucherLike[],
  pnlSalesPaise: number,
  fromDate?: string,
  toDate?: string
): SalesTieOutBreakdown {
  let dayBookGrossSalesPaise = 0;
  let outputGstInSalesPaise = 0;
  let creditNotesTaxablePaise = 0;
  let roundOffAndChargesNetPaise = 0;
  let salesVoucherCount = 0;
  let creditNoteCount = 0;

  for (const v of vouchers) {
    if (v.isCancelled) continue;
    if (fromDate && v.date && v.date < fromDate) continue;
    if (toDate && v.date && v.date > toDate) continue;

    const vType = (v.voucherType || '').trim().toLowerCase();
    const entries = v.entries || [];

    if (vType === 'sales') {
      salesVoucherCount += 1;
      dayBookGrossSalesPaise += Math.round(v.totalAmountPaise || 0);
      for (const e of entries) {
        const name = (e.ledgerName || '').trim();
        const amt = Math.round(e.amountPaise || 0);
        if (GST_LEDGER_RE.test(name)) {
          outputGstInSalesPaise += e.type === 'Cr' ? amt : -amt;
        } else if (ROUNDOFF_RE.test(name)) {
          roundOffAndChargesNetPaise += e.type === 'Cr' ? amt : -amt;
        }
      }
    } else if (vType === 'credit note') {
      creditNoteCount += 1;
      let cnGst = 0;
      for (const e of entries) {
        const name = (e.ledgerName || '').trim();
        const amt = Math.round(e.amountPaise || 0);
        if (GST_LEDGER_RE.test(name)) {
          cnGst += e.type === 'Dr' ? amt : -amt;
        }
      }
      creditNotesTaxablePaise += Math.max(0, Math.round(v.totalAmountPaise || 0) - cnGst);
    }
  }

  const reconciledNetSalesPaise =
    dayBookGrossSalesPaise - outputGstInSalesPaise - creditNotesTaxablePaise - roundOffAndChargesNetPaise;
  const unexplainedDiffPaise = reconciledNetSalesPaise - Math.round(pnlSalesPaise || 0);

  return {
    dayBookGrossSalesPaise,
    outputGstInSalesPaise,
    creditNotesTaxablePaise,
    roundOffAndChargesNetPaise,
    reconciledNetSalesPaise,
    pnlSalesPaise: Math.round(pnlSalesPaise || 0),
    unexplainedDiffPaise,
    salesVoucherCount,
    creditNoteCount
  };
}
