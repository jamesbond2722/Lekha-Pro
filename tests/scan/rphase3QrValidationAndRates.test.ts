import { describe, expect, it } from 'vitest';
import { SAMPLE_IDENTITY } from '../../src/shared/sampleIdentity';
import { getValidGstSlabsPercentOnDate, isValidGstRateBpOnDate } from '../../src/shared/gstRateSlabs';
import { decodeSignedEinvoiceQrToken, mergeQrIntoScanInvoice } from '../../src/components/scan/qrReader';
import { isGstEinvoiceJson, parseEinvoiceJsonToScanInvoice } from '../../src/components/scan/einvoiceJsonIntake';
import { validateScannedBill } from '../../src/components/scan/billValidation';
import { voteNumericReading } from '../../src/components/scan/engineVoting';
import { csvToScanInvoice } from '../../src/components/scan/spreadsheetMapper';
import type { CompanyContext } from '../../scan-engine/src/core/types';

function makeFakeJwt(dataObj: Record<string, unknown>): string {
  const hdr = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ data: JSON.stringify(dataObj) })).toString('base64url');
  return `${hdr}.${payload}.fakesignature`;
}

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

describe('R-Phase 3: Effective-dated GST slabs (CBIC 22-Sep-2025 & 01-Feb-2026)', () => {
  it('allows 12% and 28% on pre-22-Sep-2025 bills, and 5%/18%/40% on 2026 bills', () => {
    expect(isValidGstRateBpOnDate(1200, '2025-08-15')).toBe(true);
    expect(isValidGstRateBpOnDate(2800, '2025-08-15')).toBe(true);
    expect(isValidGstRateBpOnDate(4000, '2025-08-15')).toBe(false);

    expect(isValidGstRateBpOnDate(4000, '2026-03-10')).toBe(true);
    expect(isValidGstRateBpOnDate(1800, '2026-03-10')).toBe(true);
    expect(isValidGstRateBpOnDate(1200, '2026-03-10')).toBe(false);
    expect(getValidGstSlabsPercentOnDate('2026-03-10')).toContain(40);
  });
});

describe('R-Phase 3: Signed E-Invoice QR JWT decode & QR-beats-OCR merge', () => {
  it('decodes 3 synthetic IRP QR tokens offline and overrides disagreeing OCR readings', () => {
    const tokens = [
      makeFakeJwt({
        SellerGstin: SAMPLE_IDENTITY.partyGstinMaharashtra,
        BuyerGstin: SAMPLE_IDENTITY.companyGstinKarnataka,
        DocNo: SAMPLE_IDENTITY.purchaseInvoiceNo,
        DocTyp: 'INV',
        DocDt: '10/12/2026',
        TotInvVal: 11800.0,
        ItemCnt: 2,
        MainHsnCode: '3917',
        Irn: 'a'.repeat(64),
        IrnDt: '2026-12-10 10:00:00',
      }),
      makeFakeJwt({
        SellerGstin: SAMPLE_IDENTITY.companyGstinKarnataka,
        BuyerGstin: SAMPLE_IDENTITY.companyGstinKarnataka,
        DocNo: 'CN-0001',
        DocTyp: 'CRN',
        DocDt: '05-11-2026',
        TotInvVal: '5900.50',
        ItemCnt: 1,
        MainHsnCode: '7308',
        Irn: 'b'.repeat(64),
        IrnDt: '2026-11-05 11:00:00',
      }),
      makeFakeJwt({
        SellerGstin: SAMPLE_IDENTITY.partyGstinMaharashtra,
        BuyerGstin: SAMPLE_IDENTITY.companyGstinKarnataka,
        DocNo: 'DN-0002',
        DocTyp: 'DBN',
        DocDt: '01/10/2026',
        TotInvVal: 2360,
        ItemCnt: 1,
        MainHsnCode: '8471',
        Irn: 'c'.repeat(64),
        IrnDt: '2026-10-01 09:30:00',
      }),
    ];

    const decoded = tokens.map((t) => decodeSignedEinvoiceQrToken(t));
    expect(decoded[0]?.totInvValPaise).toBe(1180000);
    expect(decoded[0]?.docDtIso).toBe('2026-12-10');
    expect(decoded[1]?.totInvValPaise).toBe(590050);
    expect(decoded[2]?.docTyp).toBe('DBN');

    const ocrInv = csvToScanInvoice('Item,HSN,Qty,Rate,Amount,GST%\nPipe,3917,10,1000,10000,18', {
      fileName: 'bill.csv',
      supplierName: SAMPLE_IDENTITY.supplierA,
      supplierGstin: SAMPLE_IDENTITY.partyGstinMaharashtra,
      invoiceNo: 'OCR-WRONG-NO',
      invoiceDateIso: '2026-12-10',
      companyStateCode: SAMPLE_IDENTITY.stateCodeKarnataka,
    });

    const merged = mergeQrIntoScanInvoice(ocrInv, decoded[0]!);
    expect(merged.invoice.invoiceNo.value).toBe(SAMPLE_IDENTITY.purchaseInvoiceNo);
    expect(merged.conflicts.some((c) => c.field === 'invoiceNo')).toBe(true);
  });
});

describe('R-Phase 3: L0 E-Invoice JSON Intake, 8-Point Validation & Engine Voting', () => {
  it('parses IRP e-invoice JSON into paise-exact ScanInvoice and passes 8-point validation', () => {
    const einvJson = {
      Version: '1.1',
      Irn: 'd'.repeat(64),
      TranDtls: { RegRev: 'N' },
      DocDtls: { Typ: 'INV', No: SAMPLE_IDENTITY.purchaseInvoiceNo, Dt: '10/12/2026' },
      SellerDtls: { Gstin: SAMPLE_IDENTITY.partyGstinMaharashtra, LglNm: SAMPLE_IDENTITY.supplierA, Stcd: '27' },
      BuyerDtls: { Gstin: SAMPLE_IDENTITY.companyGstinKarnataka, LglNm: SAMPLE_IDENTITY.companyName, Pos: '29', Stcd: '29' },
      ItemList: [
        { SlNo: '1', PrdDesc: 'PVC Pipe', HsnCd: '3917', Qty: 10, Unit: 'PCS', UnitPrice: 250, Discount: 0, AssAmt: 2500, GstRt: 18, IgstAmt: 450, CgstAmt: 0, SgstAmt: 0, TotItemVal: 2950 },
      ],
      ValDtls: { AssVal: 2500, CgstVal: 0, SgstVal: 0, IgstVal: 450, CesVal: 0, RndOffAmt: 0, TotInvVal: 2950 },
    };

    expect(isGstEinvoiceJson(einvJson)).toBe(true);
    const inv = parseEinvoiceJsonToScanInvoice(einvJson);
    expect(inv.totals.grandTotal.value).toBe(295000);
    expect(inv.taxMode).toBe('inter');

    const summary = validateScannedBill(inv, COMPANY);
    expect(summary.unreadableCount).toBe(0);
    expect(summary.checkCount).toBe(0);
    expect(summary.confirmedCount).toBe(8);
  });

  it('flags engine disagreement in voteNumericReading instead of picking silently', () => {
    const agree = voteNumericReading(295000, 295000, 'Grand Total');
    expect(agree.agreed).toBe(true);
    expect(agree.needsCheck).toBe(false);

    const disagree = voteNumericReading(295000, 295500, 'Grand Total');
    expect(disagree.agreed).toBe(false);
    expect(disagree.needsCheck).toBe(true);
  });
});
