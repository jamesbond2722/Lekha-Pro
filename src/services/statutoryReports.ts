import { StockItem, Voucher } from '../types';

export interface GstSummaryReport {
  outwardTaxablePaise: number;
  outwardCgstPaise: number;
  outwardSgstPaise: number;
  outwardIgstPaise: number;
  outwardTotalTaxPaise: number;
  outwardInvoiceCount: number;

  inwardTaxablePaise: number;
  inwardCgstPaise: number;
  inwardSgstPaise: number;
  inwardIgstPaise: number;
  inwardTotalTaxPaise: number;
  inwardInvoiceCount: number;

  netCgstLiabilityPaise: number;
  netSgstLiabilityPaise: number;
  netIgstLiabilityPaise: number;
  netTotalLiabilityPaise: number;

  hsnSummary: {
    hsnCode: string;
    description: string;
    qty: number;
    unitSymbol: string;
    taxablePaise: number;
    gstRate: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    totalPaise: number;
  }[];
}

export function generateGstSummary(vouchers: Voucher[]): GstSummaryReport {
  let outwardTaxablePaise = 0;
  let outwardCgstPaise = 0;
  let outwardSgstPaise = 0;
  let outwardIgstPaise = 0;
  let outwardInvoiceCount = 0;

  let inwardTaxablePaise = 0;
  let inwardCgstPaise = 0;
  let inwardSgstPaise = 0;
  let inwardIgstPaise = 0;
  let inwardInvoiceCount = 0;

  const hsnMap = new Map<string, {
    hsnCode: string;
    description: string;
    qty: number;
    unitSymbol: string;
    taxablePaise: number;
    gstRate: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    totalPaise: number;
  }>();

  for (const vch of vouchers) {
    if (vch.voucherType === 'Sales') {
      outwardInvoiceCount++;
      outwardTaxablePaise += vch.subtotalPaise || 0;
      outwardCgstPaise += vch.cgstTotalPaise || 0;
      outwardSgstPaise += vch.sgstTotalPaise || 0;
      outwardIgstPaise += vch.igstTotalPaise || 0;

      if (vch.stockEntries) {
        for (const se of vch.stockEntries) {
          const key = `${se.hsnCode}_${se.gstRatePercent}`;
          const existing = hsnMap.get(key) || {
            hsnCode: se.hsnCode,
            description: se.itemName,
            qty: 0,
            unitSymbol: se.unitSymbol,
            taxablePaise: 0,
            gstRate: se.gstRatePercent,
            cgstPaise: 0,
            sgstPaise: 0,
            igstPaise: 0,
            totalPaise: 0
          };
          existing.qty += se.qty;
          existing.taxablePaise += se.amountPaise;
          existing.cgstPaise += se.cgstPaise;
          existing.sgstPaise += se.sgstPaise;
          existing.igstPaise += se.igstPaise;
          existing.totalPaise += se.totalPaise;
          hsnMap.set(key, existing);
        }
      }
    } else if (vch.voucherType === 'Purchase') {
      inwardInvoiceCount++;
      inwardTaxablePaise += vch.subtotalPaise || 0;
      inwardCgstPaise += vch.cgstTotalPaise || 0;
      inwardSgstPaise += vch.sgstTotalPaise || 0;
      inwardIgstPaise += vch.igstTotalPaise || 0;
    }
  }

  const outwardTotalTaxPaise = outwardCgstPaise + outwardSgstPaise + outwardIgstPaise;
  const inwardTotalTaxPaise = inwardCgstPaise + inwardSgstPaise + inwardIgstPaise;

  const netCgstLiabilityPaise = outwardCgstPaise - inwardCgstPaise;
  const netSgstLiabilityPaise = outwardSgstPaise - inwardSgstPaise;
  const netIgstLiabilityPaise = outwardIgstPaise - inwardIgstPaise;
  const netTotalLiabilityPaise = outwardTotalTaxPaise - inwardTotalTaxPaise;

  return {
    outwardTaxablePaise,
    outwardCgstPaise,
    outwardSgstPaise,
    outwardIgstPaise,
    outwardTotalTaxPaise,
    outwardInvoiceCount,

    inwardTaxablePaise,
    inwardCgstPaise,
    inwardSgstPaise,
    inwardIgstPaise,
    inwardTotalTaxPaise,
    inwardInvoiceCount,

    netCgstLiabilityPaise,
    netSgstLiabilityPaise,
    netIgstLiabilityPaise,
    netTotalLiabilityPaise,

    hsnSummary: Array.from(hsnMap.values())
  };
}

export interface StockSummaryItem {
  id: string;
  name: string;
  alias?: string;
  hsnCode: string;
  unitSymbol: string;
  openingQty: number;
  openingValuePaise: number;
  inwardQty: number;
  inwardValuePaise: number;
  outwardQty: number;
  outwardValuePaise: number;
  closingQty: number;
  avgRatePaise: number;
  closingValuePaise: number;
}

export function generateStockSummary(
  stockItems: StockItem[], 
  vouchers: Voucher[]
): StockSummaryItem[] {
  const result: StockSummaryItem[] = [];

  for (const item of stockItems) {
    let inwardQty = 0;
    let inwardValuePaise = 0;
    let outwardQty = 0;
    let outwardValuePaise = 0;

    for (const vch of vouchers) {
      if (!vch.stockEntries) continue;
      for (const se of vch.stockEntries) {
        if (se.itemId === item.id) {
          if (vch.voucherType === 'Purchase') {
            inwardQty += se.qty;
            inwardValuePaise += se.amountPaise;
          } else if (vch.voucherType === 'Sales') {
            outwardQty += se.qty;
            outwardValuePaise += se.amountPaise;
          }
        }
      }
    }

    const closingQty = item.openingQty + inwardQty - outwardQty;
    const avgRatePaise = item.standardPurchasePricePaise || item.openingRatePaise;
    const closingValuePaise = Math.max(0, closingQty) * avgRatePaise;

    result.push({
      id: item.id,
      name: item.name,
      alias: item.alias,
      hsnCode: item.hsnCode,
      unitSymbol: item.unitSymbol,
      openingQty: item.openingQty,
      openingValuePaise: item.openingValuePaise,
      inwardQty,
      inwardValuePaise,
      outwardQty,
      outwardValuePaise,
      closingQty,
      avgRatePaise,
      closingValuePaise
    });
  }

  return result;
}
