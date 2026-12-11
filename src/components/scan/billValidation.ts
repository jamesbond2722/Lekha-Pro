import type { CompanyContext, ScanInvoice } from '../../../scan-engine/src/core/types';
import { validateIndianGstin } from '../../shared/gstinValidator';
import { isValidGstRateBpOnDate, getGstRegimeOnDate } from '../../shared/gstRateSlabs';
import { formatPaise } from '../../utils/formatters';
import { formatDisplayDate } from '../../shared/periodLabels';
import type { QrMergeConflict } from './qrReader';

export type FieldTrustState = 'confirmed' | 'check' | 'unreadable';

export interface FieldValidationOutcome {
  field: string;
  label: string;
  state: FieldTrustState;
  reason?: string;
}

export interface BillValidationSummary {
  fields: FieldValidationOutcome[];
  confirmedCount: number;
  checkCount: number;
  unreadableCount: number;
}

export function validateScannedBill(
  invoice: ScanInvoice,
  company: CompanyContext,
  opts: {
    fileHash?: string;
    requiredHsnDigits?: 4 | 6;
    qrConflicts?: QrMergeConflict[];
  } = {}
): BillValidationSummary {
  const fields: FieldValidationOutcome[] = [];
  const reqHsn = opts.requiredHsnDigits ?? 4;

  // 1. Line amounts: qty * rate - discount == taxable (tolerance <= 1 paisa)
  let badLineMath = 0;
  for (const ln of invoice.lines) {
    const qty = ln.qtyMilli.value;
    const rate = ln.ratePaise.value;
    const disc = ln.discountPaise.value ?? 0;
    const taxable = ln.taxableValuePaise.value;
    if (qty !== null && rate !== null && taxable !== null) {
      const expected = Math.round((qty * rate) / 1000) - disc;
      if (Math.abs(expected - taxable) > 1) {
        badLineMath++;
      }
    }
  }
  fields.push({
    field: 'lineMath',
    label: 'Line item arithmetic',
    state: invoice.lines.length === 0 ? 'unreadable' : badLineMath > 0 ? 'check' : 'confirmed',
    reason: invoice.lines.length === 0
      ? 'No line items were detected.'
      : badLineMath > 0
        ? `${badLineMath} line(s) where Qty x Rate - Discount differs from Taxable Value.`
        : undefined,
  });

  // 2. Invoice totals: sum(taxable) + tax + roundOff == grandTotal
  const taxable = invoice.totals.taxableTotal.value;
  const cgst = invoice.totals.cgst.value ?? 0;
  const sgst = invoice.totals.sgst.value ?? 0;
  const igst = invoice.totals.igst.value ?? 0;
  const cess = invoice.totals.cess.value ?? 0;
  const roundOff = invoice.totals.roundOff.value ?? 0;
  const grand = invoice.totals.grandTotal.value;
  if (grand === null || taxable === null) {
    fields.push({
      field: 'grandTotal',
      label: 'Invoice grand total',
      state: 'unreadable',
      reason: 'Could not read taxable total or grand total.',
    });
  } else {
    const computed = taxable + cgst + sgst + igst + cess + roundOff;
    const diff = grand - computed;
    fields.push({
      field: 'grandTotal',
      label: 'Invoice grand total',
      state: Math.abs(diff) <= 1 ? 'confirmed' : 'check',
      reason: Math.abs(diff) > 1
        ? `Total differs from Taxable + Tax + Round-Off by ${formatPaise(Math.abs(diff))}.`
        : undefined,
    });
  }

  // 3. Supplier GSTIN checksum & state code
  const supGstin = (invoice.supplier.gstin.value || '').trim().toUpperCase();
  if (!supGstin) {
    fields.push({
      field: 'supplierGstin',
      label: 'Supplier GSTIN',
      state: 'unreadable',
      reason: 'Supplier GSTIN could not be read.',
    });
  } else {
    const gCheck = validateIndianGstin(supGstin);
    fields.push({
      field: 'supplierGstin',
      label: 'Supplier GSTIN',
      state: gCheck.valid ? 'confirmed' : 'check',
      reason: gCheck.valid ? undefined : gCheck.error,
    });
  }

  // 4. Tax split (CGST+SGST vs IGST) vs Place of Supply
  const supState = supGstin.length >= 2 ? supGstin.slice(0, 2) : (invoice.supplier.stateCode.value || '');
  const posState = invoice.placeOfSupplyState.value || company.stateCode || '';
  if (!supState || !posState) {
    fields.push({
      field: 'taxSplit',
      label: 'Intra / Inter-state tax split',
      state: 'check',
      reason: 'Supplier state or Place of Supply is missing.',
    });
  } else {
    const shouldBeInter = supState !== posState;
    const badInter = shouldBeInter && (cgst > 0 || sgst > 0);
    const badIntra = !shouldBeInter && igst > 0;
    fields.push({
      field: 'taxSplit',
      label: 'Intra / Inter-state tax split',
      state: badInter || badIntra ? 'check' : 'confirmed',
      reason: badInter
        ? `Inter-state bill (${supState} -> ${posState}) should charge IGST, not CGST/SGST.`
        : badIntra
          ? `Intra-state bill (${supState}) should charge CGST + SGST, not IGST.`
          : undefined,
    });
  }

  // 5. Effective-dated GST rate slab check on bill date
  const invDate = invoice.invoiceDate.value;
  const badRates = invoice.lines.filter(
    (ln) => ln.gstRateBp.value !== null && !isValidGstRateBpOnDate(ln.gstRateBp.value, invDate)
  );
  const regime = getGstRegimeOnDate(invDate);
  fields.push({
    field: 'gstRates',
    label: 'GST rate slabs on bill date',
    state: badRates.length > 0 ? 'check' : 'confirmed',
    reason: badRates.length > 0
      ? `${badRates.length} line(s) have a GST rate not active on ${formatDisplayDate(invDate || '')} (${regime.note}).`
      : undefined,
  });

  // 6. HSN code presence & digit length
  const badHsn = invoice.lines.filter((ln) => {
    const code = (ln.hsn.value || '').replace(/\D/g, '');
    return code.length < reqHsn;
  });
  fields.push({
    field: 'hsnCodes',
    label: `HSN / SAC (${reqHsn}+ digits)`,
    state: invoice.lines.length > 0 && badHsn.length > 0 ? 'check' : 'confirmed',
    reason: badHsn.length > 0 ? `${badHsn.length} item line(s) have missing or short HSN/SAC codes.` : undefined,
  });

  // 7. Invoice date (inside FY, not future) & duplicate bill check
  if (!invDate) {
    fields.push({
      field: 'invoiceDate',
      label: 'Invoice date',
      state: 'unreadable',
      reason: 'Could not read invoice date.',
    });
  } else {
    const isFuture = company.today && invDate > company.today;
    const outsideFy = invDate < company.fyStart || invDate > company.fyEnd;
    fields.push({
      field: 'invoiceDate',
      label: 'Invoice date',
      state: isFuture || outsideFy ? 'check' : 'confirmed',
      reason: isFuture
        ? `Invoice date ${formatDisplayDate(invDate)} is in the future.`
        : outsideFy
          ? `Invoice date ${formatDisplayDate(invDate)} is outside Financial Year.`
          : undefined,
    });
  }

  const normInvNo = (invoice.invoiceNo.value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const dup = company.knownInvoices.find((k) => {
    if (opts.fileHash && k.fileHash && k.fileHash === opts.fileHash) return true;
    const kNo = (k.invoiceNo || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    return Boolean(supGstin && normInvNo && k.supplierGstin?.toUpperCase() === supGstin && kNo === normInvNo);
  });
  fields.push({
    field: 'duplicateCheck',
    label: 'Duplicate bill check',
    state: dup ? 'check' : 'confirmed',
    reason: dup
      ? `Possible duplicate of bill entered on ${formatDisplayDate(dup.date)} (${formatPaise(dup.totalPaise)}).`
      : undefined,
  });

  // 8. E-invoice QR vs OCR cross-check
  const qrConflicts = opts.qrConflicts || [];
  if (qrConflicts.length > 0) {
    fields.push({
      field: 'qrCrossCheck',
      label: 'E-Invoice QR cross-check',
      state: 'check',
      reason: `QR replaced ${qrConflicts.length} field(s) where OCR disagreed: ${qrConflicts.map((c) => c.field).join(', ')}.`,
    });
  }

  return {
    fields,
    confirmedCount: fields.filter((f) => f.state === 'confirmed').length,
    checkCount: fields.filter((f) => f.state === 'check').length,
    unreadableCount: fields.filter((f) => f.state === 'unreadable').length,
  };
}
