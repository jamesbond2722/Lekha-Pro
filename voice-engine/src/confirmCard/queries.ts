// path: voice-engine/src/confirmCard/queries.ts
// The app supplies the numbers; the engine only builds the question and formats the answer.

import type { ParsedCommand } from '../intents/command';

export interface QueryApi {
  getLedgerBalance(ledgerId: string, asOf: string): { balancePaise: number; isDebit: boolean };
  getCashBalance(asOf: string): number;
  getBankBalance(bankLedgerId: string | null, asOf: string): number;
  getSalesTotal(period: string, asOf: string): number;
  getPurchasesTotal(period: string, asOf: string): number;
  getTopDebtors(n: number, asOf: string): { name: string; balancePaise: number }[];
  getTopCreditors(n: number, asOf: string): { name: string; balancePaise: number }[];
}

export interface QueryResult {
  answered: boolean;
  text: string;
}

export function answerQuery(cmd: ParsedCommand, api: QueryApi, ledgerLookup: (partyName: string) => { ledgerId: string; ledgerName: string } | null, today: string): QueryResult {
  switch (cmd.intent) {
    case 'QUERY_BALANCE': {
      const party = typeof cmd.slots.party?.value === 'string' ? cmd.slots.party.value : '';
      const hit = ledgerLookup(party);
      if (!hit) return { answered: false, text: `I could not find "${party}".` };
      const bal = api.getLedgerBalance(hit.ledgerId, today);
      return {
        answered: true,
        text: `${hit.ledgerName} ${bal.isDebit ? 'owes you' : 'you owe'} ₹ ${formatPaise(Math.abs(bal.balancePaise))} as on ${today}.`,
      };
    }
    case 'QUERY_CASH_BALANCE':
      return { answered: true, text: `Cash balance is ₹ ${formatPaise(api.getCashBalance(today))} as on ${today}.` };
    case 'QUERY_BANK_BALANCE':
      return { answered: true, text: `Bank balance is ₹ ${formatPaise(api.getBankBalance(null, today))} as on ${today}.` };
    case 'QUERY_SALES': {
      const period = String(cmd.slots.period?.value ?? 'this month');
      return { answered: true, text: `Sales ${period} total ₹ ${formatPaise(api.getSalesTotal(period, today))}.` };
    }
    case 'QUERY_PURCHASES': {
      const period = String(cmd.slots.period?.value ?? 'this month');
      return { answered: true, text: `Purchases ${period} total ₹ ${formatPaise(api.getPurchasesTotal(period, today))}.` };
    }
    case 'QUERY_TOP_DEBTORS': {
      const n = typeof cmd.slots.count?.value === 'number' ? cmd.slots.count.value : 5;
      const list = api.getTopDebtors(n, today);
      return { answered: true, text: `Top ${n} debtors: ` + list.map(d => `${d.name} ₹${formatPaise(d.balancePaise)}`).join('; ') };
    }
    case 'QUERY_TOP_CREDITORS': {
      const n = typeof cmd.slots.count?.value === 'number' ? cmd.slots.count.value : 5;
      const list = api.getTopCreditors(n, today);
      return { answered: true, text: `Top ${n} creditors: ` + list.map(d => `${d.name} ₹${formatPaise(d.balancePaise)}`).join('; ') };
    }
    case 'QUERY_OUTSTANDING': {
      const list = api.getTopDebtors(10, today);
      const total = list.reduce((s, x) => s + x.balancePaise, 0);
      return { answered: true, text: `Total outstanding ₹${formatPaise(total)} across ${list.length} parties (as on ${today}).` };
    }
    default:
      return { answered: false, text: 'I can only answer simple questions in version 1.' };
  }
}

export function formatPaise(paise: number): string {
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(paise);
  const rs = Math.floor(abs / 100);
  const p = abs % 100;
  const s = String(rs);
  const grouped = s.length <= 3 ? s : (s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + s.slice(-3));
  return `${sign}${grouped}.${String(p).padStart(2, '0')}`;
}
