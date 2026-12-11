/**
 * Phase 7A: AI Chatbot Bill Parser, Scan S1 Guards, 2-Minute Voice & Guided Drafts,
 * 11-Step First-Run Tour, Daily Spotlight (60 Tips) & Multilingual Help Center Tests.
 * Rule: Strictly < 300 lines. Strictly fictional demo identities only.
 */

import { describe, it, expect } from 'vitest';
import { SAMPLE_IDENTITY } from '../src/shared/sampleIdentity';
import { generateChatbotBillPrompt } from '../src/shared/billJsonSchema';
import { parseAndValidateChatbotBill } from '../scan-engine/src/adapters/chatbotBillParser';
import {
  canConfirmScannedField,
  checkScanInvoiceDateInFy,
  humanizeScanFieldLabel,
  sanitizeScannedBillLines,
  selectBestSupplierName
} from '../scan-engine/src/extract/supplierAndLineGuard';
import { MAX_RECORD_MS, getRemainingCountdownSeconds } from '../src/components/voice/audioMath';
import { processGuidedVoiceTurn } from '../voice-engine/src/intents/guidedDraftFlow';
import { FIRST_RUN_TOUR, filterTourStepsForCompany } from '../src/content/tourRegistry';
import {
  OFFLINE_SPOTLIGHT_TIPS,
  evaluateDailySpotlight,
  recordSpotlightAccepted,
  recordSpotlightDismissal,
  type SpotlightState
} from '../src/services/dailySpotlightEngine';
import { HELP_TOPICS, resolveHelpTopicForScreen, searchHelpTopics } from '../src/content/help/helpTopicsRegistry';

describe('Phase 7A: Chatbot Intake, Scan Guards, Voice, Tour, Spotlight & Help', () => {
  it('Part C: repairs markdown-wrapped chatbot JSON, converts decimals to integer paise, and validates GSTIN & totals', () => {
    const prompt = generateChatbotBillPrompt({ language: 'en' });
    expect(prompt).toContain('"schemaVersion":"1.0"');

    const rawChatbotReply = `Here is the extracted bill JSON:
\`\`\`json
{
  "schemaVersion": "1.0",
  "billType": "purchase",
  "supplier": {
    "name": "${SAMPLE_IDENTITY.supplierA}",
    "gstin": "${SAMPLE_IDENTITY.partyGstinMaharashtra}",
    "stateCode": "27"
  },
  "invoiceNumber": "${SAMPLE_IDENTITY.purchaseInvoiceNo}",
  "invoiceDate": "2026-05-14",
  "placeOfSupplyStateCode": "29",
  "lines": [
    {
      "lineNo": 1,
      "description": "Steel Angle",
      "hsnSac": "7216",
      "quantity": "10",
      "unit": "PCS",
      "rate": "1000.00",
      "discount": "1000.00",
      "taxableValue": "9000.00",
      "gstRatePercent": "18",
      "igst": "1620.00",
    }
  ],
  "grandTotal": 10,620.00,
}
\`\`\``;

    const res = parseAndValidateChatbotBill(rawChatbotReply, {
      fyStartDate: '2026-04-01',
      fyEndDate: '2027-03-31',
      companyStateCode: '29'
    });

    expect(res.success).toBe(true);
    expect(res.bill?.supplierName).toBe(SAMPLE_IDENTITY.supplierA);
    expect(res.bill?.lines[0].qtyMilli).toBe(10000);
    expect(res.bill?.lines[0].taxablePaise).toBe(900000);
    expect(res.bill?.lines[0].igstPaise).toBe(162000);
    expect(res.bill?.grandTotalPaise).toBe(1062000);
  });

  it('Part C negative: catches tampered GSTIN checksum and mismatched grand total', () => {
    const badReply = JSON.stringify({
      schemaVersion: '1.0',
      billType: 'purchase',
      supplier: { name: SAMPLE_IDENTITY.supplierA, gstin: SAMPLE_IDENTITY.invalidSampleGstin },
      invoiceNumber: 'INV-99',
      invoiceDate: '2026-05-14',
      lines: [{ description: 'Item', taxableValue: '1000.00', gstRatePercent: '18', igst: '180.00' }],
      grandTotal: '5000.00'
    });
    const res = parseAndValidateChatbotBill(badReply);
    expect(res.success).toBe(false);
    expect(res.issues.some((i) => i.field === 'supplier.gstin')).toBe(true);
    expect(res.issues.some((i) => i.field === 'grandTotal')).toBe(true);
  });

  it('Scan S1: picks Party Name over masthead, filters email/address rows, suppresses zero-row tax, and humanizes labels', () => {
    const supplier = selectBestSupplierName([
      { text: 'TAX INVOICE', isMasthead: true },
      { label: "Party's Name:", text: SAMPLE_IDENTITY.supplierA }
    ]);
    expect(supplier).toBe(SAMPLE_IDENTITY.supplierA);

    const lines = sanitizeScannedBillLines([
      { lineNo: 1, description: 'demo@example.com', qtyMilli: 0, ratePaise: 0, taxablePaise: 0, cgstPaise: 900, sgstPaise: 900, igstPaise: 0, totalPaise: 0 },
      { lineNo: 2, description: 'Zero Row Item', qtyMilli: 1000, ratePaise: 0, taxablePaise: 0, cgstPaise: 500, sgstPaise: 500, igstPaise: 0, totalPaise: 0 },
      { lineNo: 3, description: 'Valid Item', qtyMilli: 2000, ratePaise: 50000, taxablePaise: 100000, cgstPaise: 9000, sgstPaise: 9000, igstPaise: 0, totalPaise: 118000 }
    ]);
    expect(lines).toHaveLength(2);
    expect(lines[0].cgstPaise).toBe(0);
    expect(lines[1].description).toBe('Valid Item');

    expect(humanizeScanFieldLabel('Line 1 qtyMilli')).toBe('Item 1 — Quantity');
    expect(canConfirmScannedField('')).toBe(false);
    expect(canConfirmScannedField('INV-0001')).toBe(true);
    expect(checkScanInvoiceDateInFy('2025-02-01', '2026-04-01', '2027-03-31').inRange).toBe(false);
  });

  it('Voice VO1 & VO2: enforces 120s limit with final-15s countdown and guides multi-turn Journal drafting', () => {
    expect(MAX_RECORD_MS).toBe(120000);
    expect(getRemainingCountdownSeconds(50000)).toBeNull();
    expect(getRemainingCountdownSeconds(110000)).toBe(10);

    const ledgers = ['Depreciation & Amortisation', 'Accumulated Depreciation', 'Current Bank A/c'];
    const t1 = processGuidedVoiceTurn({ utterance: 'Hi, hello', activeSession: null, companyLedgerNames: ledgers });
    expect(t1.intent).toBe('GREETING');

    const t2 = processGuidedVoiceTurn({ utterance: 'I want to pass a journal entry', activeSession: null, companyLedgerNames: ledgers });
    expect(t2.intent).toBe('DRAFT_JOURNAL');
    expect(t2.session?.awaitingSlot).toBe('debitLedger');

    const t3 = processGuidedVoiceTurn({ utterance: 'Depreciation', activeSession: t2.session, companyLedgerNames: ledgers });
    expect(t3.session?.debitLedgerName).toBe('Depreciation & Amortisation');
    expect(t3.session?.awaitingSlot).toBe('creditLedger');

    const t4 = processGuidedVoiceTurn({ utterance: 'Accumulated Depreciation', activeSession: t3.session, companyLedgerNames: ledgers });
    expect(t4.session?.awaitingSlot).toBe('amount');

    const t5 = processGuidedVoiceTurn({ utterance: '15000', activeSession: t4.session, companyLedgerNames: ledgers });
    expect(t5.session?.awaitingSlot).toBe('confirm');

    const t6 = processGuidedVoiceTurn({ utterance: 'Confirm', activeSession: t5.session, companyLedgerNames: ledgers });
    expect(t6.readyDraft?.amountPaise).toBe(1500000);
    expect(t6.readyDraft?.voucherType).toBe('Journal');
  });

  it('Part F (F1, F2, F3): validates 11-step Tour filtering, 60-tip Daily Spotlight rules, and en/hi/kn Help Center', () => {
    expect(FIRST_RUN_TOUR.steps).toHaveLength(11);
    const nonGstSteps = filterTourStepsForCompany(FIRST_RUN_TOUR.steps, { enabledFeatures: new Set() });
    expect(nonGstSteps.some((s) => s.id === 'step_08_gst_compliance')).toBe(false);

    expect(OFFLINE_SPOTLIGHT_TIPS).toHaveLength(60);
    const baseState: SpotlightState = {
      firstLaunchDate: '2026-05-01',
      lastSpotlightDate: null,
      seenTipIds: [],
      consecutiveDismissals: 0,
      tipsEnabled: true
    };
    // Suppressed on Day 1
    expect(
      evaluateDailySpotlight({
        todayIso: '2026-05-01',
        state: baseState,
        enabledFeatures: new Set(['gst']),
        isTourOpen: false,
        isModalOpen: false,
        isLockScreen: false,
        isVoucherDirty: false,
        daysSinceLastBackup: 0
      })
    ).toBeNull();

    // Shown on Day 2, once per day, and offers disable after 3 dismissals
    const cardDay2 = evaluateDailySpotlight({
      todayIso: '2026-05-02',
      state: baseState,
      enabledFeatures: new Set(['gst']),
      isTourOpen: false,
      isModalOpen: false,
      isLockScreen: false,
      isVoucherDirty: false,
      daysSinceLastBackup: 0
    });
    expect(cardDay2?.kind).toBe('feature_tip');

    const afterAccept = recordSpotlightAccepted(baseState, '2026-05-02', cardDay2!.tipId);
    expect(
      evaluateDailySpotlight({
        todayIso: '2026-05-02',
        state: afterAccept,
        enabledFeatures: new Set(['gst']),
        isTourOpen: false,
        isModalOpen: false,
        isLockScreen: false,
        isVoucherDirty: false,
        daysSinceLastBackup: 0
      })
    ).toBeNull();

    const d3 = recordSpotlightDismissal(recordSpotlightDismissal(baseState, '2026-05-02'), '2026-05-03');
    const cardDay4 = evaluateDailySpotlight({
      todayIso: '2026-05-04',
      state: d3,
      enabledFeatures: new Set(['gst']),
      isTourOpen: false,
      isModalOpen: false,
      isLockScreen: false,
      isVoucherDirty: false,
      daysSinceLastBackup: 0
    });
    expect(cardDay4?.offerDisableAfterDismiss).toBe(true);

    // Help Center resolves screen topics and carries en/hi/kn entries
    expect(resolveHelpTopicForScreen('scan_bill').id).toBe('help_scan_and_chatbot');
    expect(searchHelpTopics('depreciation', 'en').length).toBeGreaterThan(0);
    for (const topic of HELP_TOPICS) {
      expect(topic.en.title.length).toBeGreaterThan(0);
      expect(topic.hi.title.length).toBeGreaterThan(0);
      expect(topic.kn.title.length).toBeGreaterThan(0);
    }
  });
});
