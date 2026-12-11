/**
 * LekhaPro: Untrusted AI Chatbot Bill JSON Extractor, Repairer & Validator (Part C)
 * Accepts raw pasted text or uploaded file contents from any external AI chatbot,
 * repairs common formatting quirks, converts decimals to integer paise & qty_milli,
 * and validates GSTIN checksum, HSN length, FY date bounds, CGST/SGST vs IGST, and totals.
 * Rule: Strictly < 300 lines. Zero eval/code execution.
 */

import {
  BILL_JSON_SCHEMA_VERSION,
  decimalTextToPaise,
  decimalTextToQtyMilli,
  type LekhaProBillJsonRaw,
  type NormalizedBillLinePaise,
  type NormalizedChatbotBill
} from '../../../src/shared/billJsonSchema';
import { validateGstin } from '../gst/gstin';

export const MAX_CHATBOT_PAYLOAD_BYTES = 512 * 1024; // 512 KB untrusted input ceiling

export interface ChatbotBillValidationIssue {
  field: string;
  severity: 'error' | 'warning';
  message: string;
}

export interface ChatbotBillParseResult {
  success: boolean;
  bill?: NormalizedChatbotBill;
  issues: ChatbotBillValidationIssue[];
  repairedJsonText?: string;
}

/**
 * Extracts and repairs JSON embedded inside prose, markdown fences, smart quotes,
 * trailing commas, or unquoted comma-formatted numbers (e.g. 1,234.50).
 */
export function repairUntrustedChatbotJson(rawText: string): string {
  let s = (rawText || '').trim();
  // Strip ```json ... ``` or ``` ... ``` fences
  const fenceMatch = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    s = fenceMatch[1].trim();
  }
  // Extract outermost { ... } block if chatbot wrapped reply in prose
  const firstBrace = s.indexOf('{');
  const lastBrace = s.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    s = s.slice(firstBrace, lastBrace + 1);
  }
  // Normalize smart quotes
  s = s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
  // Quote unquoted Indian/Western comma numbers after colons (e.g. : 1,23,456.78 -> : "123456.78")
  s = s.replace(/:\s*(-?\d{1,3}(?:,\d{2,3})+(?:\.\d+)?)\s*(?=[,}\]])/g, (_m, numStr: string) => {
    return `: "${numStr.replace(/,/g, '')}"`;
  });
  // Remove trailing commas before } or ]
  s = s.replace(/,\s*([}\]])/g, '$1');
  return s;
}

export function parseAndValidateChatbotBill(
  rawInput: string,
  opts: { fyStartDate?: string; fyEndDate?: string; companyStateCode?: string } = {}
): ChatbotBillParseResult {
  const issues: ChatbotBillValidationIssue[] = [];
  if (!rawInput || !rawInput.trim()) {
    return {
      success: false,
      issues: [{ field: 'root', severity: 'error', message: 'Chatbot reply is empty. Paste the JSON reply first.' }]
    };
  }
  if (rawInput.length > MAX_CHATBOT_PAYLOAD_BYTES) {
    return {
      success: false,
      issues: [{ field: 'root', severity: 'error', message: 'Uploaded reply exceeds the 512 KB safety limit.' }]
    };
  }

  const repaired = repairUntrustedChatbotJson(rawInput);
  let parsed: LekhaProBillJsonRaw;
  try {
    parsed = JSON.parse(repaired) as LekhaProBillJsonRaw;
  } catch (err: any) {
    return {
      success: false,
      repairedJsonText: repaired,
      issues: [
        {
          field: 'json',
          severity: 'error',
          message: `Could not read JSON from chatbot reply (${err?.message || 'syntax error'}). Copy the prompt again and ask for JSON only.`
        }
      ]
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      success: false,
      repairedJsonText: repaired,
      issues: [{ field: 'root', severity: 'error', message: 'Expected a single JSON object representing one bill.' }]
    };
  }

  if (parsed.schemaVersion && parsed.schemaVersion !== BILL_JSON_SCHEMA_VERSION) {
    issues.push({
      field: 'schemaVersion',
      severity: 'warning',
      message: `Schema version "${parsed.schemaVersion}" differs from "${BILL_JSON_SCHEMA_VERSION}". Please verify fields.`
    });
  }

  const supplierName = (parsed.supplier?.name || '').trim();
  if (!supplierName) {
    issues.push({ field: 'supplier.name', severity: 'warning', message: 'Supplier / Party name is missing.' });
  }

  const supplierGstin = (parsed.supplier?.gstin || '').trim().toUpperCase();
  if (supplierGstin) {
    const gstCheck = validateGstin(supplierGstin);
    if (!gstCheck.valid) {
      issues.push({
        field: 'supplier.gstin',
        severity: 'error',
        message: `Supplier GSTIN "${supplierGstin}" failed checksum (${gstCheck.reason || 'invalid'}).`
      });
    }
  }

  const invoiceNumber = (parsed.invoiceNumber || '').trim();
  if (!invoiceNumber) {
    issues.push({ field: 'invoiceNumber', severity: 'warning', message: 'Invoice number is missing.' });
  }

  const invoiceDate = (parsed.invoiceDate || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(invoiceDate)) {
    issues.push({ field: 'invoiceDate', severity: 'error', message: 'Invoice date must be in YYYY-MM-DD format.' });
  } else if (
    (opts.fyStartDate && invoiceDate < opts.fyStartDate) ||
    (opts.fyEndDate && invoiceDate > opts.fyEndDate)
  ) {
    issues.push({
      field: 'invoiceDate',
      severity: 'warning',
      message: `Invoice date ${invoiceDate} is outside the active financial year (${opts.fyStartDate} to ${opts.fyEndDate}).`
    });
  }

  const rawLines = Array.isArray(parsed.lines) ? parsed.lines : [];
  if (rawLines.length === 0) {
    issues.push({ field: 'lines', severity: 'error', message: 'No line items were found in the chatbot reply.' });
  }

  const lines: NormalizedBillLinePaise[] = rawLines.map((l, idx) => {
    const hsn = (l.hsnSac || '').replace(/\s+/g, '');
    if (hsn && ![4, 6, 8].includes(hsn.length)) {
      issues.push({
        field: `lines[${idx}].hsnSac`,
        severity: 'warning',
        message: `Line ${idx + 1}: HSN/SAC "${hsn}" should be 4, 6, or 8 digits.`
      });
    }
    const ratePct = parseFloat(String(l.gstRatePercent ?? '0')) || 0;
    return {
      lineNo: l.lineNo ?? idx + 1,
      description: (l.description || '').trim() || `Item ${idx + 1}`,
      hsnSac: hsn,
      qtyMilli: decimalTextToQtyMilli(l.quantity),
      unit: (l.unit || 'NOS').trim().toUpperCase(),
      ratePaise: decimalTextToPaise(l.rate),
      discountPaise: decimalTextToPaise(l.discount),
      taxablePaise: decimalTextToPaise(l.taxableValue),
      gstRateBp: Math.round(ratePct * 100),
      cgstPaise: decimalTextToPaise(l.cgst),
      sgstPaise: decimalTextToPaise(l.sgst),
      igstPaise: decimalTextToPaise(l.igst),
      cessPaise: decimalTextToPaise(l.cess)
    };
  });

  const chargesPaise = (parsed.additionalCharges || []).map((c) => ({
    label: c.label || 'Additional Charge',
    amountPaise: decimalTextToPaise(c.amount),
    gstRateBp: Math.round((parseFloat(String(c.gstRatePercent ?? '0')) || 0) * 100)
  }));

  const roundOffPaise = decimalTextToPaise(parsed.roundOff);
  const grandTotalPaise = decimalTextToPaise(parsed.grandTotal);

  const linesTaxable = lines.reduce((s, l) => s + l.taxablePaise, 0);
  const linesTax = lines.reduce((s, l) => s + l.cgstPaise + l.sgstPaise + l.igstPaise + l.cessPaise, 0);
  const chargesTotal = chargesPaise.reduce((s, c) => s + c.amountPaise, 0);
  const computedTotal = linesTaxable + linesTax + chargesTotal + roundOffPaise;

  if (grandTotalPaise > 0 && Math.abs(computedTotal - grandTotalPaise) > 100) {
    issues.push({
      field: 'grandTotal',
      severity: 'error',
      message: `Totals do not match: lines + tax + charges = ₹${(computedTotal / 100).toFixed(2)}, but grand total is ₹${(grandTotalPaise / 100).toFixed(2)}.`
    });
  }

  const supplierState = (parsed.supplier?.stateCode || (supplierGstin ? supplierGstin.slice(0, 2) : '')).trim();
  const posState = (parsed.placeOfSupplyStateCode || opts.companyStateCode || '').trim();
  const hasIntra = lines.some((l) => l.cgstPaise > 0 || l.sgstPaise > 0);
  const hasInter = lines.some((l) => l.igstPaise > 0);
  if (supplierState && posState) {
    if (supplierState === posState && hasInter) {
      issues.push({
        field: 'taxSplit',
        severity: 'warning',
        message: `Supplier state (${supplierState}) matches Place of Supply (${posState}), so CGST + SGST is expected instead of IGST.`
      });
    } else if (supplierState !== posState && hasIntra) {
      issues.push({
        field: 'taxSplit',
        severity: 'warning',
        message: `Supplier state (${supplierState}) differs from Place of Supply (${posState}), so IGST is expected instead of CGST + SGST.`
      });
    }
  }

  const bill: NormalizedChatbotBill = {
    schemaVersion: parsed.schemaVersion || BILL_JSON_SCHEMA_VERSION,
    billType: parsed.billType || 'purchase',
    supplierName,
    supplierGstin,
    supplierAddress: (parsed.supplier?.address || '').trim(),
    supplierStateCode: supplierState,
    buyerName: (parsed.buyer?.name || '').trim(),
    buyerGstin: (parsed.buyer?.gstin || '').trim().toUpperCase(),
    invoiceNumber,
    invoiceDate,
    placeOfSupplyStateCode: posState,
    reverseCharge: Boolean(parsed.reverseCharge),
    lines,
    chargesPaise,
    roundOffPaise,
    grandTotalPaise: grandTotalPaise || computedTotal,
    notes: (parsed.notes || '').trim(),
    confidence: parsed.confidence || {}
  };

  return {
    success: !issues.some((i) => i.severity === 'error'),
    bill,
    issues,
    repairedJsonText: repaired
  };
}
