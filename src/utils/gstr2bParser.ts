export interface ParsedGstr2bLine {
  gstin: string;
  supplierName?: string;
  invoiceNo: string;
  invoiceDate: string;
  invoiceType?: string;
  invoiceValuePaise: number;
  taxableValuePaise: number;
  igstPaise?: number;
  cgstPaise?: number;
  sgstPaise?: number;
  cessPaise?: number;
}

function toPaise(val: any): number {
  const num = Number(val);
  return Number.isFinite(num) ? Math.round(num * 100) : 0;
}

function normaliseDateIso(raw: string): string {
  const s = String(raw || '').trim();
  const dmy = s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : new Date().toISOString().slice(0, 10);
}

/**
 * Parses either a GSTN Portal GSTR-2B JSON download (`data.docdata.b2b` or array)
 * or a plain CSV (`GSTIN, Supplier, Invoice No, Date, Taxable, IGST, CGST, SGST, Total`)
 * into integer-paise rows ready for `gst:import2b`.
 */
export function parseGstr2bFile(content: string): ParsedGstr2bLine[] {
  const trimmed = (content || '').trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed);
    const out: ParsedGstr2bLine[] = [];
    const b2bList = Array.isArray(parsed)
      ? parsed
      : parsed?.data?.docdata?.b2b || parsed?.docdata?.b2b || parsed?.b2b || [];

    for (const sup of b2bList) {
      if (Array.isArray(sup?.inv)) {
        const ctin = String(sup.ctin || sup.gstin || '').trim();
        const trdnm = String(sup.trdnm || sup.supplierName || '').trim() || undefined;
        for (const inv of sup.inv) {
          const items = Array.isArray(inv.items) ? inv.items : [];
          let txval = 0;
          let igst = 0;
          let cgst = 0;
          let sgst = 0;
          let cess = 0;
          for (const it of items) {
            txval += toPaise(it.txval);
            igst += toPaise(it.igst);
            cgst += toPaise(it.cgst);
            sgst += toPaise(it.sgst);
            cess += toPaise(it.cess);
          }
          if (items.length === 0) {
            txval = toPaise(inv.txval);
            igst = toPaise(inv.igst);
            cgst = toPaise(inv.cgst);
            sgst = toPaise(inv.sgst);
            cess = toPaise(inv.cess);
          }
          if (!ctin || !inv.inum) continue;
          out.push({
            gstin: ctin,
            supplierName: trdnm,
            invoiceNo: String(inv.inum),
            invoiceDate: normaliseDateIso(inv.dt || inv.idt),
            invoiceType: inv.typ || 'R',
            invoiceValuePaise: toPaise(inv.val) || txval + igst + cgst + sgst + cess,
            taxableValuePaise: txval,
            igstPaise: igst,
            cgstPaise: cgst,
            sgstPaise: sgst,
            cessPaise: cess
          });
        }
      } else if (sup?.gstin && sup?.invoiceNo) {
        out.push({
          gstin: String(sup.gstin).trim(),
          supplierName: sup.supplierName ? String(sup.supplierName) : undefined,
          invoiceNo: String(sup.invoiceNo),
          invoiceDate: normaliseDateIso(sup.invoiceDate || ''),
          invoiceValuePaise: Number(sup.invoiceValuePaise) || toPaise(sup.invoiceValue),
          taxableValuePaise: Number(sup.taxableValuePaise) || toPaise(sup.taxableValue),
          igstPaise: Number(sup.igstPaise) || toPaise(sup.igst),
          cgstPaise: Number(sup.cgstPaise) || toPaise(sup.cgst),
          sgstPaise: Number(sup.sgstPaise) || toPaise(sup.sgst)
        });
      }
    }
    return out;
  }

  // CSV fallback: GSTIN, Supplier Name, Invoice No, Date, Taxable, IGST, CGST, SGST[, Total]
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const startIdx = /gstin/i.test(lines[0] || '') ? 1 : 0;
  const rows: ParsedGstr2bLine[] = [];
  for (let i = startIdx; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cols.length < 5 || !cols[0] || !cols[2]) continue;
    const taxable = toPaise(cols[4]);
    const igst = toPaise(cols[5]);
    const cgst = toPaise(cols[6]);
    const sgst = toPaise(cols[7]);
    const val = cols[8] ? toPaise(cols[8]) : taxable + igst + cgst + sgst;
    rows.push({
      gstin: cols[0],
      supplierName: cols[1] || undefined,
      invoiceNo: cols[2],
      invoiceDate: normaliseDateIso(cols[3]),
      invoiceValuePaise: val,
      taxableValuePaise: taxable,
      igstPaise: igst,
      cgstPaise: cgst,
      sgstPaise: sgst
    });
  }
  return rows;
}
