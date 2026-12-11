import { describe, expect, it } from 'vitest';
import { SAMPLE_IDENTITY } from '../../../src/shared/sampleIdentity';
import { decodeSignedEinvoiceQrToken } from '../../../src/components/scan/qrReader';
import { parseEinvoiceJsonToScanInvoice } from '../../../src/components/scan/einvoiceJsonIntake';
import { csvToScanInvoice } from '../../../src/components/scan/spreadsheetMapper';
import { validateScannedBill } from '../../../src/components/scan/billValidation';
import type { CompanyContext } from '../../../scan-engine/src/core/types';

const COMPANY: CompanyContext = {
  name: SAMPLE_IDENTITY.companyName,
  gstin: SAMPLE_IDENTITY.companyGstinKarnataka,
  stateCode: SAMPLE_IDENTITY.stateCodeKarnataka,
  fyStart: '2026-04-01',
  fyEnd: '2027-03-31',
  today: '2026-12-10',
  ledgers: [],
  items: [],
  knownInvoices: [],
  templates: [],
};

describe('Golden Scan Accuracy Gate (Synthetic Benchmark)', () => {
  it('achieves >= 95% exact field accuracy across synthetic L0 JSON, L1 QR, and CSV purchase bills', () => {
    let totalChecks = 0;
    let passedChecks = 0;

    // 5 synthetic e-invoice JSON bills
    for (let i = 1; i <= 5; i++) {
      const taxable = i * 1000;
      const igst = Math.round(taxable * 0.18);
      const total = taxable + igst;
      const inv = parseEinvoiceJsonToScanInvoice({
        Irn: String(i).repeat(64).slice(0, 64),
        DocDtls: { Typ: 'INV', No: `PUR-000${i}`, Dt: `0${i}/12/2026` },
        SellerDtls: { Gstin: SAMPLE_IDENTITY.partyGstinMaharashtra, LglNm: SAMPLE_IDENTITY.supplierA, Stcd: '27' },
        BuyerDtls: { Gstin: SAMPLE_IDENTITY.companyGstinKarnataka, LglNm: SAMPLE_IDENTITY.companyName, Pos: '29', Stcd: '29' },
        ItemList: [{ SlNo: '1', PrdDesc: `Item ${i}`, HsnCd: '3917', Qty: 1, UnitPrice: taxable, AssAmt: taxable, GstRt: 18, IgstAmt: igst, TotItemVal: total }],
        ValDtls: { AssVal: taxable, IgstVal: igst, TotInvVal: total },
      });
      const val = validateScannedBill(inv, COMPANY);
      totalChecks += 4;
      if (inv.supplier.gstin.value === SAMPLE_IDENTITY.partyGstinMaharashtra) passedChecks++;
      if (inv.invoiceNo.value === `PUR-000${i}`) passedChecks++;
      if (inv.totals.grandTotal.value === total * 100) passedChecks++;
      if (val.unreadableCount === 0) passedChecks++;
    }

    // 5 synthetic QR JWT bills
    for (let i = 1; i <= 5; i++) {
      const hdr = Buffer.from(JSON.stringify({ alg: 'RS256' })).toString('base64url');
      const payload = Buffer.from(JSON.stringify({
        data: JSON.stringify({
          SellerGstin: SAMPLE_IDENTITY.partyGstinMaharashtra,
          BuyerGstin: SAMPLE_IDENTITY.companyGstinKarnataka,
          DocNo: `QR-000${i}`,
          DocTyp: 'INV',
          DocDt: `10/12/2026`,
          TotInvVal: i * 1180,
          ItemCnt: 1,
          MainHsnCode: '3917',
          Irn: String(i + 4).repeat(64).slice(0, 64),
        }),
      })).toString('base64url');
      const qr = decodeSignedEinvoiceQrToken(`${hdr}.${payload}.sig`);
      totalChecks += 3;
      if (qr?.sellerGstin === SAMPLE_IDENTITY.partyGstinMaharashtra) passedChecks++;
      if (qr?.docNo === `QR-000${i}`) passedChecks++;
      if (qr?.totInvValPaise === i * 118000) passedChecks++;
    }

    // 5 synthetic CSV bills
    for (let i = 1; i <= 5; i++) {
      const inv = csvToScanInvoice(`Item,HSN,Qty,Rate,Amount,GST%\nItem ${i},3917,${i},500,${i * 500},18`, {
        fileName: `csv_${i}.csv`,
        supplierName: SAMPLE_IDENTITY.supplierA,
        supplierGstin: SAMPLE_IDENTITY.companyGstinKarnataka,
        invoiceNo: `CSV-000${i}`,
        invoiceDateIso: '2026-12-10',
        companyStateCode: SAMPLE_IDENTITY.stateCodeKarnataka,
      });
      totalChecks += 3;
      if (inv.supplier.gstin.value === SAMPLE_IDENTITY.companyGstinKarnataka) passedChecks++;
      if (inv.totals.taxableTotal.value === i * 50000) passedChecks++;
      if (inv.totals.grandTotal.value === Math.round(i * 50000 * 1.18)) passedChecks++;
    }

    const accuracy = passedChecks / totalChecks;
    expect(accuracy).toBeGreaterThanOrEqual(0.95);
  });
});
