import { VoucherType, VoucherEntry, StockEntry, Ledger } from '../../types';
import { generateId } from '../../utils/formatters';

export function recalculateStockVoucherEntries(
  activeType: VoucherType,
  stockEntries: StockEntry[],
  partyLedgerId: string,
  isInterState: boolean,
  ledgers: Ledger[]
): VoucherEntry[] | null {
  if (activeType !== 'Sales' && activeType !== 'Purchase') return null;
  if (stockEntries.length === 0) return null;

  let subtotalPaise = 0;
  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;

  for (const se of stockEntries) {
    subtotalPaise += se.amountPaise;
    cgstPaise += se.cgstPaise;
    sgstPaise += se.sgstPaise;
    igstPaise += se.igstPaise;
  }

  const grandTotalPaise = subtotalPaise + cgstPaise + sgstPaise + igstPaise;
  const party = ledgers.find(l => l.id === partyLedgerId);
  const partyName = party?.name || 'Party A/c';

  if (activeType === 'Sales') {
    const salesAccountName = isInterState ? 'Sales Accounts - Interstate @ 18%' : 'Sales Accounts - Local @ 18%';
    const salesLedger = ledgers.find(l => l.name === salesAccountName) || ledgers.find(l => l.groupId === 'grp_sales_accounts') || ledgers[0];

    const entries: VoucherEntry[] = [
      {
        id: generateId('ve'),
        ledgerId: partyLedgerId,
        ledgerName: partyName,
        type: 'Dr',
        amountPaise: grandTotalPaise
      },
      {
        id: generateId('ve'),
        ledgerId: salesLedger?.id || 'led_sales',
        ledgerName: salesLedger?.name || salesAccountName,
        type: 'Cr',
        amountPaise: subtotalPaise
      }
    ];

    if (isInterState && igstPaise > 0) {
      const igstLedger = ledgers.find(l => l.id === 'led_igst') || ledgers[0];
      entries.push({
        id: generateId('ve'),
        ledgerId: igstLedger.id,
        ledgerName: igstLedger.name,
        type: 'Cr',
        amountPaise: igstPaise
      });
    } else {
      if (cgstPaise > 0) {
        const cgstLedger = ledgers.find(l => l.id === 'led_cgst') || ledgers[0];
        entries.push({
          id: generateId('ve'),
          ledgerId: cgstLedger.id,
          ledgerName: cgstLedger.name,
          type: 'Cr',
          amountPaise: cgstPaise
        });
      }
      if (sgstPaise > 0) {
        const sgstLedger = ledgers.find(l => l.id === 'led_sgst') || ledgers[0];
        entries.push({
          id: generateId('ve'),
          ledgerId: sgstLedger.id,
          ledgerName: sgstLedger.name,
          type: 'Cr',
          amountPaise: sgstPaise
        });
      }
    }
    return entries;
  }

  if (activeType === 'Purchase') {
    const purAccountName = isInterState ? 'Purchase Accounts - Interstate @ 18%' : 'Purchase Accounts - Local @ 18%';
    const purLedger = ledgers.find(l => l.name === purAccountName) || ledgers.find(l => l.groupId === 'grp_purchase_accounts') || ledgers[0];

    const entries: VoucherEntry[] = [
      {
        id: generateId('ve'),
        ledgerId: purLedger?.id || 'led_purchase',
        ledgerName: purLedger?.name || purAccountName,
        type: 'Dr',
        amountPaise: subtotalPaise
      }
    ];

    if (isInterState && igstPaise > 0) {
      const igstLedger = ledgers.find(l => l.id === 'led_igst') || ledgers[0];
      entries.push({
        id: generateId('ve'),
        ledgerId: igstLedger.id,
        ledgerName: igstLedger.name,
        type: 'Cr',
        amountPaise: igstPaise
      });
    } else {
      if (cgstPaise > 0) {
        const cgstLedger = ledgers.find(l => l.id === 'led_cgst') || ledgers[0];
        entries.push({
          id: generateId('ve'),
          ledgerId: cgstLedger.id,
          ledgerName: cgstLedger.name,
          type: 'Cr',
          amountPaise: cgstPaise
        });
      }
      if (sgstPaise > 0) {
        const sgstLedger = ledgers.find(l => l.id === 'led_sgst') || ledgers[0];
        entries.push({
          id: generateId('ve'),
          ledgerId: sgstLedger.id,
          ledgerName: sgstLedger.name,
          type: 'Cr',
          amountPaise: sgstPaise
        });
      }
    }

    entries.push({
      id: generateId('ve'),
      ledgerId: partyLedgerId,
      ledgerName: partyName,
      type: 'Cr',
      amountPaise: grandTotalPaise
    });
    return entries;
  }

  return null;
}
