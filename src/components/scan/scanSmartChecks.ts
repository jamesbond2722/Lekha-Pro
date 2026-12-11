import type { BBox, CompanyContext, ScanInvoice } from '../../../scan-engine/src/core/types';
import { validateIndianGstin } from '../../shared/gstinValidator';
import { formatPaise } from '../../utils/formatters';
import { formatDisplayDate } from '../../shared/periodLabels';

export interface SmartScanCheck {
  id: string;
  severity: 'error' | 'warning' | 'info';
  title: string;
  detail: string;
  where?: BBox;
  fixLabel?: string;
  applyFix?: (inv: ScanInvoice) => ScanInvoice;
}

export function runSmartScanChecks(
  invoice: ScanInvoice,
  company: CompanyContext,
  fileHash = ''
): SmartScanCheck[] {
  const checks: SmartScanCheck[] = [];
  const supGstin = (invoice.supplier.gstin.value || '').trim().toUpperCase();

  // 1. GSTIN checksum & state code match
  if (supGstin) {
    const gCheck = validateIndianGstin(supGstin);
    if (!gCheck.valid) {
      checks.push({
        id: 'gstin-checksum',
        severity: 'error',
        title: 'Invalid Supplier GSTIN',
        detail: gCheck.error || 'GSTIN check digit failed.',
        where: invoice.supplier.gstin.where,
      });
    } else if (invoice.supplier.stateCode.value && invoice.supplier.stateCode.value !== gCheck.stateCode) {
      checks.push({
        id: 'gstin-state-mismatch',
        severity: 'warning',
        title: 'Supplier State differs from GSTIN prefix',
        detail: `GSTIN starts with ${gCheck.stateCode} but state is ${invoice.supplier.stateCode.value}.`,
        where: invoice.supplier.gstin.where,
        fixLabel: `Set state to ${gCheck.stateCode}`,
        applyFix: (inv) => {
          const next: ScanInvoice = JSON.parse(JSON.stringify(inv));
          next.supplier.stateCode = { value: gCheck.stateCode, confidence: 1, status: 'ok' };
          return next;
        },
      });
    }
  }

  // 2. Tax split (CGST+SGST vs IGST) vs Place of Supply
  const cgst = invoice.totals.cgst.value ?? 0;
  const sgst = invoice.totals.sgst.value ?? 0;
  const igst = invoice.totals.igst.value ?? 0;
  const supState = supGstin.length >= 2 ? supGstin.slice(0, 2) : (invoice.supplier.stateCode.value || '');
  const posState = invoice.placeOfSupplyState.value || company.stateCode || '';

  if (supState && posState) {
    const shouldBeInter = supState !== posState;
    if (shouldBeInter && (cgst > 0 || sgst > 0) && igst === 0) {
      checks.push({
        id: 'tax-split-inter',
        severity: 'error',
        title: 'Inter-state bill has CGST/SGST instead of IGST',
        detail: `Supplier state (${supState}) differs from Place of Supply (${posState}).`,
        where: invoice.totals.cgst.where || invoice.totals.sgst.where,
        fixLabel: 'Convert to IGST',
        applyFix: (inv) => {
          const next: ScanInvoice = JSON.parse(JSON.stringify(inv));
          const tot = (next.totals.cgst.value ?? 0) + (next.totals.sgst.value ?? 0);
          next.totals.igst = { value: tot, confidence: 1, status: 'ok' };
          next.totals.cgst = { value: 0, confidence: 1, status: 'ok' };
          next.totals.sgst = { value: 0, confidence: 1, status: 'ok' };
          next.taxMode = 'inter';
          return next;
        },
      });
    } else if (!shouldBeInter && igst > 0 && cgst === 0 && sgst === 0) {
      checks.push({
        id: 'tax-split-intra',
        severity: 'error',
        title: 'Intra-state bill has IGST instead of CGST + SGST',
        detail: `Supplier and Place of Supply are both state ${posState}.`,
        where: invoice.totals.igst.where,
        fixLabel: 'Split into CGST + SGST',
        applyFix: (inv) => {
          const next: ScanInvoice = JSON.parse(JSON.stringify(inv));
          const tot = next.totals.igst.value ?? 0;
          const half = Math.floor(tot / 2);
          next.totals.cgst = { value: half, confidence: 1, status: 'ok' };
          next.totals.sgst = { value: tot - half, confidence: 1, status: 'ok' };
          next.totals.igst = { value: 0, confidence: 1, status: 'ok' };
          next.taxMode = 'intra';
          return next;
        },
      });
    }
  }

  // 3. Taxable + Tax + RoundOff == Grand Total
  const taxable = invoice.totals.taxableTotal.value ?? 0;
  const roundOff = invoice.totals.roundOff.value ?? 0;
  const grand = invoice.totals.grandTotal.value ?? 0;
  const computedGrand = taxable + cgst + sgst + igst + roundOff;
  if (grand > 0 && computedGrand !== grand) {
    const diff = grand - computedGrand;
    checks.push({
      id: 'totals-mismatch',
      severity: Math.abs(diff) <= 100 ? 'warning' : 'error',
      title: 'Grand total does not match taxable + tax',
      detail: `Difference of ${formatPaise(Math.abs(diff))} (${formatPaise(computedGrand)} vs ${formatPaise(grand)}).`,
      where: invoice.totals.grandTotal.where,
      fixLabel: `Set Grand Total to ${formatPaise(computedGrand)}`,
      applyFix: (inv) => {
        const next: ScanInvoice = JSON.parse(JSON.stringify(inv));
        next.totals.grandTotal = { value: computedGrand, confidence: 1, status: 'ok' };
        return next;
      },
    });
  }

  // 4. Financial Year date check
  const invDate = invoice.invoiceDate.value || '';
  if (invDate && (invDate < company.fyStart || invDate > company.fyEnd)) {
    checks.push({
      id: 'outside-fy',
      severity: 'warning',
      title: 'Invoice date is outside current Financial Year',
      detail: `Bill date ${formatDisplayDate(invDate)} is outside ${formatDisplayDate(company.fyStart)} to ${formatDisplayDate(company.fyEnd)}.`,
      where: invoice.invoiceDate.where,
    });
  }

  // 5. Duplicate bill check (same GSTIN + Invoice No OR same file hash)
  const normInvNo = (invoice.invoiceNo.value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const dup = company.knownInvoices.find((k) => {
    if (fileHash && k.fileHash && k.fileHash === fileHash) return true;
    const kNo = (k.invoiceNo || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    return Boolean(supGstin && normInvNo && k.supplierGstin?.toUpperCase() === supGstin && kNo === normInvNo);
  });
  if (dup) {
    checks.push({
      id: 'duplicate-bill',
      severity: 'error',
      title: 'Possible duplicate purchase bill',
      detail: `Already entered on ${formatDisplayDate(dup.date)} for ${formatPaise(dup.totalPaise)}.`,
    });
  }

  return checks;
}
