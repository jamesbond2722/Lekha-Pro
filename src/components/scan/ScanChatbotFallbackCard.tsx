import React, { useState } from 'react';
import { copyText } from '../../utils/copyText';
import { Copy, Check, Sparkles, ArrowRight } from 'lucide-react';
import { generateChatbotBillPrompt } from '../../shared/billJsonSchema';
import { parseAndValidateChatbotBill } from '../../../scan-engine/src/adapters/chatbotBillParser';
import type { Field, ScanInvoice, ScanLine } from '../../../scan-engine/src/core/types';

function okField<T>(value: T | null): Field<T> {
  return { value, confidence: value === null ? 0 : 1, status: value === null ? 'missing' : 'ok' };
}

interface ScanChatbotFallbackCardProps {
  companyName?: string;
  companyStateCode?: string;
  onImportInvoice: (inv: ScanInvoice) => void;
}

export const ScanChatbotFallbackCard: React.FC<ScanChatbotFallbackCardProps> = ({
  companyStateCode,
  onImportInvoice,
}) => {
  const [lang, setLang] = useState<'en' | 'hi'>('en');
  const [copied, setCopied] = useState(false);
  const [rawJson, setRawJson] = useState('');
  const [issues, setIssues] = useState<Array<{ field: string; severity: string; message: string }>>([]);

  const promptText = generateChatbotBillPrompt({ language: lang });

  const handleCopyPrompt = async () => {
    await copyText(promptText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleParse = () => {
    const res = parseAndValidateChatbotBill(rawJson, { companyStateCode });
    setIssues(res.issues);
    if (!res.success || !res.bill) return;
    const b = res.bill;
    const supState = b.supplierStateCode || (b.supplierGstin ? b.supplierGstin.slice(0, 2) : '');
    const isInter = Boolean(supState && companyStateCode && supState !== companyStateCode);

    const lines: ScanLine[] = b.lines.map((ln, idx) => ({
      lineNo: ln.lineNo || idx + 1,
      description: okField(ln.description || `Item ${idx + 1}`),
      hsn: okField(ln.hsnSac),
      qtyMilli: okField(ln.qtyMilli),
      unit: okField(ln.unit),
      ratePaise: okField(ln.ratePaise),
      discountPaise: okField(ln.discountPaise),
      taxableValuePaise: okField(ln.taxablePaise),
      gstRateBp: okField(ln.gstRateBp),
      cgstPaise: okField(ln.cgstPaise),
      sgstPaise: okField(ln.sgstPaise),
      igstPaise: okField(ln.igstPaise),
      cessPaise: okField(ln.cessPaise),
      amountPaise: okField(ln.taxablePaise + ln.cgstPaise + ln.sgstPaise + ln.igstPaise + ln.cessPaise),
    }));

    const taxableSum = lines.reduce((s, l) => s + (l.taxableValuePaise.value || 0), 0);
    const cgstSum = lines.reduce((s, l) => s + (l.cgstPaise.value || 0), 0);
    const sgstSum = lines.reduce((s, l) => s + (l.sgstPaise.value || 0), 0);
    const igstSum = lines.reduce((s, l) => s + (l.igstPaise.value || 0), 0);
    const cessSum = lines.reduce((s, l) => s + (l.cessPaise.value || 0), 0);

    const inv: ScanInvoice = {
      id: `ai_bill_${Date.now()}`,
      kind: 'tax_invoice',
      direction: b.billType === 'sales' ? 'sale' : 'purchase',
      pages: [1, 1],
      supplier: {
        name: okField(b.supplierName || null),
        gstin: okField(b.supplierGstin || null),
        pan: okField(b.supplierGstin && b.supplierGstin.length === 15 ? b.supplierGstin.slice(2, 12) : null),
        stateCode: okField(supState || null),
      },
      buyer: {
        name: okField(b.buyerName || null),
        gstin: okField(b.buyerGstin || null),
        pan: { value: '', confidence: 0, status: 'missing' },
        stateCode: okField(companyStateCode || null),
      },
      invoiceNo: okField(b.invoiceNumber || null),
      invoiceDate: okField(b.invoiceDate || null),
      placeOfSupplyState: okField(b.placeOfSupplyStateCode || companyStateCode || null),
      reverseCharge: b.reverseCharge,
      priceIncludesTax: false,
      taxMode: isInter ? 'inter' : 'intra',
      lines,
      charges: b.chargesPaise.map((c) => ({ kind: 'other' as const, label: c.label, amountPaise: c.amountPaise })),
      totals: {
        taxableTotal: okField(taxableSum),
        cgst: okField(cgstSum),
        sgst: okField(sgstSum),
        igst: okField(igstSum),
        cess: okField(cessSum),
        roundOff: okField(b.roundOffPaise),
        grandTotal: okField(b.grandTotalPaise),
        amountInWords: { value: null, confidence: 0, status: 'missing' },
      },
      issues: [],
      status: 'ready_for_review',
    };

    onImportInvoice(inv);
  };

  return (
    <div className="bg-surface border border-line rounded-xl p-3 space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-gradient-to-br from-accent to-info text-accent-fg ring-2 ring-accent/25">
            <Sparkles className="w-4 h-4" />
          </span>
          <div>
            <div className="font-bold text-fg">AI Chatbot Bill Fallback (100% Offline)</div>
            <div className="text-[11px] text-fg-muted">
              For handwritten or messy bills: copy prompt to any AI chatbot with your photo, then paste JSON back here.
            </div>
          </div>
        </div>
        <select
          aria-label="Prompt language"
          value={lang}
          onChange={(e) => setLang(e.target.value as 'en' | 'hi')}
          className="px-2 py-1 rounded border border-line bg-app text-fg text-xs"
        >
          <option value="en">English Prompt</option>
          <option value="hi">Hindi Prompt</option>
        </select>
      </div>

      <div className="flex items-center justify-between gap-2 p-2 rounded border border-line bg-app">
        <span className="text-[11px] text-fg-muted truncate">
          1. Copy strict JSON prompt &rarr; attach bill photo in ChatGPT/Gemini/Claude
        </span>
        <button
          type="button"
          onClick={() => void handleCopyPrompt()}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-accent text-accent-fg font-semibold shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied!' : 'Copy Prompt'}
        </button>
      </div>

      <textarea
        rows={6}
        value={rawJson}
        onChange={(e) => setRawJson(e.target.value)}
        placeholder="2. Paste the AI JSON response here..."
        className="w-full rounded border border-line bg-app p-2 text-xs font-mono text-fg"
      />

      {issues.length > 0 && (
        <div className="p-2 rounded border border-warning/40 bg-warning/10 text-warning space-y-0.5 text-[11px]">
          {issues.map((iss, i) => (
            <div key={i}>• {iss.field}: {iss.message}</div>
          ))}
        </div>
      )}

      <button
        type="button"
        disabled={!rawJson.trim()}
        onClick={handleParse}
        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-accent text-accent-fg font-semibold disabled:opacity-50"
      >
        <span>3. Validate &amp; Load into Review Table</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
