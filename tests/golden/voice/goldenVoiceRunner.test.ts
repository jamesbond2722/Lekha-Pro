import { describe, expect, it } from 'vitest';
import { SAMPLE_IDENTITY } from '../../../src/shared/sampleIdentity';
import { buildCommand } from '../../../voice-engine/src/intents/command';
import { matchSpokenParty } from '../../../voice-engine/src/entities/matchLedger';
import type { LedgerRef } from '../../../scan-engine/src/core/types';

const TODAY = '2026-12-10';
const LEDGERS: LedgerRef[] = [
  { id: 'led_cust_a', name: SAMPLE_IDENTITY.customerA, groupName: 'Sundry Debtors' },
  { id: 'led_cust_b', name: SAMPLE_IDENTITY.customerB, groupName: 'Sundry Debtors' },
  { id: 'led_sup_a', name: SAMPLE_IDENTITY.supplierA, groupName: 'Sundry Creditors' },
];

describe('Golden Voice Accuracy Gate (Hinglish + English + Devanagari)', () => {
  it('achieves >= 95% intent accuracy and >= 98% exact amount accuracy', () => {
    const cases: Array<{ text: string; intent: string; paise?: number; partyId?: string }> = [
      { text: 'what is the cash balance', intent: 'QUERY_CASH_BALANCE' },
      { text: 'bank balance', intent: 'QUERY_BANK_BALANCE' },
      { text: `how much does ${SAMPLE_IDENTITY.customerA} owe`, intent: 'QUERY_BALANCE', partyId: 'led_cust_a' },
      { text: `${SAMPLE_IDENTITY.customerA} ka kitna baaki hai`, intent: 'QUERY_BALANCE', partyId: 'led_cust_a' },
      { text: `received 5000 from ${SAMPLE_IDENTITY.customerA} in cash today`, intent: 'DRAFT_RECEIPT', paise: 500000, partyId: 'led_cust_a' },
      { text: `paanch hazaar ${SAMPLE_IDENTITY.customerA} se cash mila`, intent: 'DRAFT_RECEIPT', paise: 500000, partyId: 'led_cust_a' },
      { text: `पाँच हज़ार ${SAMPLE_IDENTITY.customerA} से कैश मिला`, intent: 'DRAFT_RECEIPT', paise: 500000, partyId: 'led_cust_a' },
      { text: `paid 2500 to ${SAMPLE_IDENTITY.supplierA} by bank today`, intent: 'DRAFT_PAYMENT', paise: 250000, partyId: 'led_sup_a' },
      { text: `ढाई हज़ार ${SAMPLE_IDENTITY.supplierA} को कैश दिया`, intent: 'DRAFT_PAYMENT', paise: 250000, partyId: 'led_sup_a' },
      { text: `received 1,25,000 from ${SAMPLE_IDENTITY.customerB} via UPI`, intent: 'DRAFT_RECEIPT', paise: 12500000, partyId: 'led_cust_b' },
      { text: 'sales this month', intent: 'QUERY_SALES' },
      { text: 'purchases this month', intent: 'QUERY_PURCHASES' },
      { text: 'top 5 customers owing', intent: 'QUERY_TOP_DEBTORS' },
      { text: 'GST payable this month', intent: 'QUERY_GST_PAYABLE' },
      { text: 'stock of PVC Pipe', intent: 'QUERY_STOCK' },
    ];

    let intentHits = 0;
    let amountTotal = 0;
    let amountHits = 0;

    for (const c of cases) {
      const cmd = buildCommand(c.text, { today: TODAY });
      if (cmd.intent === c.intent) intentHits++;
      if (c.paise !== undefined) {
        amountTotal++;
        if (cmd.slots.amount?.value === c.paise) amountHits++;
      }
      if (c.partyId && typeof cmd.slots.party?.value === 'string') {
        const m = matchSpokenParty(cmd.slots.party.value, LEDGERS);
        expect(m.best?.ledgerId).toBe(c.partyId);
      }
    }

    expect(intentHits / cases.length).toBeGreaterThanOrEqual(0.95);
    expect(amountHits / amountTotal).toBeGreaterThanOrEqual(0.98);
  });
});
