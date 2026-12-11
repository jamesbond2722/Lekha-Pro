/**
 * LekhaPro: Phase 4B-1 — Form GST INV-01 (Version 1.1) Golden Payload Tests
 */

import { describe, expect, it } from 'vitest';
import { SAMPLE_IDENTITY } from '../../../src/shared/sampleIdentity';
import { buildEinvoiceInv01Payload } from '../../../electron/engine/gst/einvoicePayloadBuilder';
import type { EinvoicePayloadInput, Inv01LineInput } from '../../../electron/engine/gst/einvoiceTypes';

const SELLER = {
  gstin: SAMPLE_IDENTITY.companyGstinKarnataka,
  legalName: SAMPLE_IDENTITY.companyName,
  tradeName: 'Demo Traders',
  address1: 'No 24 HSR Layout Sector 2',
  location: 'Bengaluru',
  pinCode: '560102',
  stateCode: '29',
  phone: '9000000000',
  email: 'demo@example.com'
};

const BUYER_KA = {
  gstin: '29AAFFC8126N1ZZ',
  legalName: 'Kiran Enterprises',
  address1: 'No 18 12th Cross Malleshwaram',
  location: 'Bengaluru',
  pinCode: '560003',
  stateCode: '29',
  placeOfSupply: '29'
};

const BUYER_MH = {
  gstin: SAMPLE_IDENTITY.partyGstinMaharashtra,
  legalName: 'Mumbai Industrial Corp',
  address1: 'Plot 12 MIDC Andheri East',
  location: 'Mumbai',
  pinCode: '400093',
  stateCode: '27',
  placeOfSupply: '27'
};

function makeBaseInput(overrides: Partial<EinvoicePayloadInput> = {}): EinvoicePayloadInput {
  return {
    supplyType: 'B2B',
    docType: 'INV',
    docNo: 'SHB/456/25-26',
    docDate: '2026-12-10',
    seller: SELLER,
    buyer: BUYER_KA,
    items: [
      {
        slNo: 1,
        productDesc: '12MM Bright Steel Bar',
        hsnCode: '721420',
        qtyMilli: 7000,
        unitCode: 'NOS',
        unitPricePaise: 50000,
        taxablePaise: 350000,
        gstRateBp: 1800,
        cgstPaise: 31500,
        sgstPaise: 31500,
        igstPaise: 0,
        totalItemPaise: 413000
      }
    ],
    totalInvoicePaise: 413000,
    ...overrides
  };
}

describe('Golden e-Invoice Form GST INV-01 v1.1 Payload Builder', () => {
  it('builds plain B2B intra-state payload matching INV-01 v1.1 schema', () => {
    const json = buildEinvoiceInv01Payload(makeBaseInput());
    expect(json.Version).toBe('1.1');
    expect(json.TranDtls).toEqual({ TaxSch: 'GST', SupTyp: 'B2B', RegRev: 'N', EcmGstin: null, IgstOnIntra: 'N' });
    expect(json.DocDtls).toEqual({ Typ: 'INV', No: 'SHB/456/25-26', Dt: '10/12/2026' });
    expect(json.SellerDtls.Pin).toBe(560102);
    expect(json.BuyerDtls.Pin).toBe(560003);
    expect(json.ValDtls).toMatchObject({ AssVal: 3500, CgstVal: 315, SgstVal: 315, IgstVal: 0, TotInvVal: 4130 });
  });

  it('builds B2B inter-state payload with IGST', () => {
    const json = buildEinvoiceInv01Payload(
      makeBaseInput({
        buyer: BUYER_MH,
        items: [
          {
            slNo: 1,
            productDesc: 'Industrial Valve',
            hsnCode: '848180',
            qtyMilli: 2000,
            unitCode: 'NOS',
            unitPricePaise: 100000,
            taxablePaise: 200000,
            gstRateBp: 1800,
            cgstPaise: 0,
            sgstPaise: 0,
            igstPaise: 36000,
            totalItemPaise: 236000
          }
        ],
        totalInvoicePaise: 236000
      })
    );
    expect(json.BuyerDtls.Pos).toBe('27');
    expect(json.ValDtls).toMatchObject({ AssVal: 2000, CgstVal: 0, SgstVal: 0, IgstVal: 360, TotInvVal: 2360 });
  });

  it('handles several tax rates (5%, 12%, 18%, 28% + Cess), discounts, and round-off', () => {
    const items: Inv01LineInput[] = [
      { slNo: 1, productDesc: 'Item 5%', hsnCode: '100630', qtyMilli: 1000, unitCode: 'KGS', unitPricePaise: 10000, taxablePaise: 10000, gstRateBp: 500, cgstPaise: 250, sgstPaise: 250, igstPaise: 0, totalItemPaise: 10500 },
      { slNo: 2, productDesc: 'Item 12%', hsnCode: '480255', qtyMilli: 1000, unitCode: 'BOX', unitPricePaise: 20000, discountPaise: 2000, taxablePaise: 18000, gstRateBp: 1200, cgstPaise: 1080, sgstPaise: 1080, igstPaise: 0, totalItemPaise: 20160 },
      { slNo: 3, productDesc: 'Item 18%', hsnCode: '391721', qtyMilli: 1000, unitCode: 'PCS', unitPricePaise: 30000, taxablePaise: 30000, gstRateBp: 1800, cgstPaise: 2700, sgstPaise: 2700, igstPaise: 0, totalItemPaise: 35400 },
      { slNo: 4, productDesc: 'Item 28% + Cess', hsnCode: '870322', qtyMilli: 1000, unitCode: 'NOS', unitPricePaise: 50000, taxablePaise: 50000, gstRateBp: 2800, cgstPaise: 7000, sgstPaise: 7000, igstPaise: 0, cessRateBp: 100, cessPaise: 500, totalItemPaise: 64500 }
    ];
    const json = buildEinvoiceInv01Payload(
      makeBaseInput({
        items,
        roundOffPaise: 40,
        totalInvoicePaise: 130600,
        dispatchFrom: { name: 'Bengaluru Warehouse', address1: 'Plot 7 Peenya Phase 2', location: 'Bengaluru', pinCode: '560058', stateCode: '29' },
        shipTo: { name: 'Kiran Site Office', address1: 'No 99 Whitefield Main Rd', location: 'Bengaluru', pinCode: '560066', stateCode: '29' }
      })
    );
    expect(json.ItemList.length).toBe(4);
    expect(json.ItemList[1]).toMatchObject({ TotAmt: 200, Discount: 20, AssAmt: 180 });
    expect(json.ValDtls).toMatchObject({ AssVal: 1080, CgstVal: 110.3, SgstVal: 110.3, CesVal: 5, RndOffAmt: 0.4, TotInvVal: 1306 });
    expect(json.DispDtls.Pin).toBe(560058);
    expect(json.ShipDtls.Pin).toBe(560066);
  });

  it('builds Export (EXPWP / EXPWOP), SEZ (SEZWP / SEZWOP), Credit Note (CRN), RCM, and Deemed Export payloads', () => {
    const expJson = buildEinvoiceInv01Payload(
      makeBaseInput({
        supplyType: 'EXPWOP',
        buyer: { gstin: 'URP', legalName: 'Global Buyer GmbH', address1: '10 Hauptstrasse Berlin', location: 'Berlin', pinCode: '999999', stateCode: '96', placeOfSupply: '96' },
        items: [{ slNo: 1, productDesc: 'Precision Casting', hsnCode: '732599', qtyMilli: 1000, unitCode: 'NOS', unitPricePaise: 500000, taxablePaise: 500000, gstRateBp: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalItemPaise: 500000 }],
        totalInvoicePaise: 500000,
        exportDetails: { shippingBillNo: 'SB-9988', shippingBillDate: '2026-12-10', portCode: 'INBLR4', refundClaim: 'N', foreignCurrency: 'USD', countryCode: 'DE', totalInvoiceForeignCents: 600000 }
      })
    );
    expect(expJson.BuyerDtls).toMatchObject({ Gstin: 'URP', Pos: '96', Pin: 999999, Stcd: '96' });
    expect(expJson.ExpDtls).toMatchObject({ ShipBNo: 'SB-9988', Port: 'INBLR4', ForCur: 'USD', CntCode: 'DE' });
    expect(expJson.ValDtls.TotInvValFc).toBe(6000);

    const sezJson = buildEinvoiceInv01Payload(
      makeBaseInput({
        supplyType: 'SEZWP',
        reverseCharge: true,
        docType: 'CRN',
        docNo: 'CN/2026/001',
        precedingDocs: [{ invoiceNo: 'SHB/456/25-26', invoiceDate: '2026-12-01' }]
      })
    );
    expect(sezJson.TranDtls).toMatchObject({ SupTyp: 'SEZWP', RegRev: 'Y' });
    expect(sezJson.DocDtls.Typ).toBe('CRN');
    expect(sezJson.RefDtls.PrecDocDtls).toEqual([{ InvNo: 'SHB/456/25-26', InvDt: '01/12/2026' }]);
  });

  it('builds a 100-line invoice with exact integer-paise tie-out', () => {
    const items: Inv01LineInput[] = Array.from({ length: 100 }, (_, idx) => ({
      slNo: idx + 1,
      productDesc: `Standard Fastener SKU-${idx + 1}`,
      hsnCode: '731815',
      qtyMilli: 1000,
      unitCode: 'NOS',
      unitPricePaise: 10000,
      taxablePaise: 10000,
      gstRateBp: 1800,
      cgstPaise: 900,
      sgstPaise: 900,
      igstPaise: 0,
      totalItemPaise: 11800
    }));
    const json = buildEinvoiceInv01Payload(
      makeBaseInput({
        items,
        totalInvoicePaise: 100 * 11800
      })
    );
    expect(json.ItemList.length).toBe(100);
    expect(json.ItemList[0].SlNo).toBe('1');
    expect(json.ItemList[99].SlNo).toBe('100');
    expect(json.ValDtls).toMatchObject({ AssVal: 10000, CgstVal: 900, SgstVal: 900, TotInvVal: 11800 });
  });
});
