// @vitest-environment jsdom
/**
 * LekhaPro: Phase 6B — QR Matrix Encoding + jsQR Decode Round-Trip, IRN Pending /
 * Cancelled Marks, WARN vs BLOCK Print Policy, PDF Font Embedding, and Thermal QR Tests
 */

import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import jsQR from 'jsqr';
import { buildQrMatrix } from '../src/utils/qrCodeSvg';
import { buildSmartInvoicePdfFilename, saveVoucherAsPdf } from '../src/utils/invoicePdfHelper';
import { SAMPLE_IDENTITY } from '../src/shared/sampleIdentity';
import type { Company, Voucher } from '../src/types';

function encodeMatrixToRgba(matrix: boolean[][], scale = 6, quiet = 4): { data: Uint8ClampedArray; width: number; height: number } {
  const modulesCount = matrix.length + quiet * 2;
  const width = modulesCount * scale;
  const height = modulesCount * scale;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const my = Math.floor(y / scale) - quiet;
    for (let x = 0; x < width; x++) {
      const mx = Math.floor(x / scale) - quiet;
      const isDark = my >= 0 && my < matrix.length && mx >= 0 && mx < matrix.length ? matrix[my][mx] : false;
      const val = isDark ? 0 : 255;
      const idx = (y * width + x) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }
  return { data, width, height };
}

const COMPANY: Company = {
  id: 'comp_1',
  name: 'Surabhi Hardwares Pvt Ltd',
  gstin: SAMPLE_IDENTITY.companyGstinKarnataka,
  state: 'Karnataka',
  stateCode: '29',
  city: 'Bengaluru',
  pinCode: '560102',
  address: 'No 24 HSR Layout',
  phone: '08025721234',
  email: 'accounts@surabhihardwares.in',
  panNumber: 'AACCT3705E',
  financialYearStart: '2026-04-01',
  financialYearEnd: '2027-03-31',
  booksBeginningFrom: '2026-04-01',
  baseCurrencySymbol: '₹'
};

function makeVch(overrides: Partial<Voucher> = {}): Voucher {
  return {
    id: 'vch_qr',
    companyId: 'comp_1',
    voucherNumber: 'INV-77',
    voucherType: 'Sales',
    date: '2026-12-10',
    partyLedgerId: 'led_b',
    partyName: 'Kiran Enterprises',
    partyGstin: '29AAFFC8126N1ZZ',
    partyState: 'Karnataka',
    partyStateCode: '29',
    isInterState: false,
    narration: 'Hardware supply',
    entries: [],
    stockEntries: [
      { id: 's1', itemId: 'i1', itemName: 'Steel Bar', hsnCode: '721420', qty: 1, qtyMilli: 1000, unitSymbol: 'NOS', ratePaise: 10000, amountPaise: 10000, gstRatePercent: 18, cgstPaise: 900, sgstPaise: 900, igstPaise: 0, totalPaise: 11800 }
    ],
    subtotalPaise: 10000,
    cgstTotalPaise: 900,
    sgstTotalPaise: 900,
    igstTotalPaise: 0,
    roundOffPaise: 0,
    totalAmountPaise: 11800,
    createdAt: '2026-12-10T10:00:00Z',
    updatedAt: '2026-12-10T10:00:00Z',
    ...overrides
  };
}

let mockVch: Voucher | null = makeVch({ irn: 'a'.repeat(64), irnQrCode: 'SIGNED_QR_TOKEN_29AACCT3705E1Z5_INV77' } as any);
let mockMode: 'taxInvoice' | 'thermal' = 'taxInvoice';
let mockSettings: any = { showBankOnInvoice: true, thermalReceipt: true, thermalPaperWidth: '80mm', turnoverBand: 'above_10cr' };

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    printVoucher: mockVch,
    setPrintVoucher: (v: Voucher | null) => { mockVch = v; },
    printMode: mockMode,
    setPrintMode: (m: any) => { mockMode = m; },
    activeCompany: COMPANY,
    pluginSettings: mockSettings,
    ledgers: [],
    vouchers: mockVch ? [mockVch] : []
  })
}));

vi.mock('../src/i18n/LanguageContext', () => ({
  useTranslation: () => ({
    t: (k: string) => (k === 'invAuthSignatory' ? 'Authorised Signatory' : k),
    tm: (s: string) => s,
    language: 'en',
    displayMode: 'en'
  })
}));

import { TaxInvoicePrint } from '../src/components/print/TaxInvoicePrint';
import { ThermalReceiptPrint } from '../src/components/print/ThermalReceiptPrint';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  delete (window as any).electronAPI;
  mockMode = 'taxInvoice';
  mockSettings = { showBankOnInvoice: true, thermalReceipt: true, thermalPaperWidth: '80mm', turnoverBand: 'above_10cr' };
  mockVch = makeVch({ irn: 'a'.repeat(64), irnQrCode: 'SIGNED_QR_TOKEN_29AACCT3705E1Z5_INV77' } as any);
});

describe('Phase 6B: QR Round-Trip Decode, IRN Pending/Cancelled Marks, Warn/Block & PDF/Thermal', () => {
  it('encodes signed QR text into a matrix that jsQR decodes back to the exact stored string', () => {
    const storedQr = 'SIGNED_QR_INV_001_29AACCT3705E1Z5_1180.00';
    const matrix = buildQrMatrix(storedQr);
    const { data, width, height } = encodeMatrixToRgba(matrix, 8, 4);
    const decoded = jsQR(data, width, height);
    expect(decoded?.data).toBe(storedQr);
  });

  it('renders QR box on A4 & thermal receipt, shows CANCELLED mark on cancelled IRN, and shows IRN pending when missing', () => {
    render(<TaxInvoicePrint />);
    expect(screen.getByTestId('einvoice-qr-box')).toBeTruthy();

    cleanup();
    mockMode = 'thermal';
    render(<ThermalReceiptPrint />);
    expect(screen.getByTestId('thermal-einvoice-qr')).toBeTruthy();

    cleanup();
    mockMode = 'taxInvoice';
    mockVch = makeVch({ isCancelled: true, irn: 'b'.repeat(64) } as any);
    render(<TaxInvoicePrint />);
    expect(screen.getByTestId('einvoice-cancelled-mark').textContent).toContain('CANCELLED');

    cleanup();
    mockVch = makeVch({ irn: undefined, irnQrCode: undefined } as any);
    render(<TaxInvoicePrint />);
    expect(screen.getByTestId('einvoice-irn-pending-mark').textContent).toContain('IRN pending');
  });

  it('enforces BLOCK vs WARN print mode and passes font embedding flag to savePdf', async () => {
    mockVch = makeVch({ irn: undefined, irnQrCode: undefined } as any);
    mockSettings = { ...mockSettings, irnMissingPrintMode: 'BLOCK' };
    render(<TaxInvoicePrint />);
    expect(screen.getByTestId('einvoice-irn-block-banner')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Print Invoice/i }));
    expect(screen.getByTestId('print-pdf-status').textContent).toContain('Printing blocked');

    const savePdfMock = vi.fn().mockResolvedValue({ success: true, filePath: 'C:/out/INV-77.pdf' });
    (window as any).electronAPI = { savePdf: savePdfMock };
    const sampleDoc = makeVch();
    expect(buildSmartInvoicePdfFilename(sampleDoc)).toContain('INV-77');
    await saveVoucherAsPdf(sampleDoc, 'A4');
    expect(savePdfMock).toHaveBeenCalledWith(expect.objectContaining({ embedFonts: true, pageSize: 'A4' }));
  });
});
