import { VoucherType, VoucherEntry, StockEntry, Ledger } from '../../types';
import { generateId } from '../../utils/formatters';

export function recalculateStockVoucherEntries(
  activeType: VoucherType,
  stockEntries: StockEntry[],
  partyLedgerId: string,
  isInterState: boolean,
  ledgers: Ledger[]
): VoucherEntry[] | null {
  const supported = ['Sales', 'Purchase', 'Credit Note', 'Debit Note'];
  if (!supported.includes(activeType) || stockEntries.length === 0) return null;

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
  const party = ledgers.find((l) => l.id === partyLedgerId);
  const partyName = party?.name || 'Party A/c';

  const igstLedger = ledgers.find((l) => l.id === 'led_igst' || l.name.includes('IGST')) || ledgers[0];
  const cgstLedger = ledgers.find((l) => l.id === 'led_cgst' || l.name.includes('CGST')) || ledgers[0];
  const sgstLedger = ledgers.find((l) => l.id === 'led_sgst' || l.name.includes('SGST')) || ledgers[0];

  if (activeType === 'Sales') {
    const salesLedger = ledgers.find((l) => l.groupId === 'grp_sales_accounts') || ledgers[0];
    const entries: VoucherEntry[] = [
      { id: generateId('ve'), ledgerId: partyLedgerId, ledgerName: partyName, type: 'Dr', amountPaise: grandTotalPaise },
      { id: generateId('ve'), ledgerId: salesLedger.id, ledgerName: salesLedger.name, type: 'Cr', amountPaise: subtotalPaise }
    ];
    if (isInterState && igstPaise > 0) {
      entries.push({ id: generateId('ve'), ledgerId: igstLedger.id, ledgerName: igstLedger.name, type: 'Cr', amountPaise: igstPaise });
    } else {
      if (cgstPaise > 0) entries.push({ id: generateId('ve'), ledgerId: cgstLedger.id, ledgerName: cgstLedger.name, type: 'Cr', amountPaise: cgstPaise });
      if (sgstPaise > 0) entries.push({ id: generateId('ve'), ledgerId: sgstLedger.id, ledgerName: sgstLedger.name, type: 'Cr', amountPaise: sgstPaise });
    }
    return entries;
  }

  if (activeType === 'Purchase') {
    const purLedger = ledgers.find((l) => l.groupId === 'grp_purchase_accounts') || ledgers[0];
    const entries: VoucherEntry[] = [
      { id: generateId('ve'), ledgerId: purLedger.id, ledgerName: purLedger.name, type: 'Dr', amountPaise: subtotalPaise }
    ];
    if (isInterState && igstPaise > 0) {
      entries.push({ id: generateId('ve'), ledgerId: igstLedger.id, ledgerName: igstLedger.name, type: 'Dr', amountPaise: igstPaise });
    } else {
      if (cgstPaise > 0) entries.push({ id: generateId('ve'), ledgerId: cgstLedger.id, ledgerName: cgstLedger.name, type: 'Dr', amountPaise: cgstPaise });
      if (sgstPaise > 0) entries.push({ id: generateId('ve'), ledgerId: sgstLedger.id, ledgerName: sgstLedger.name, type: 'Dr', amountPaise: sgstPaise });
    }
    entries.push({ id: generateId('ve'), ledgerId: partyLedgerId, ledgerName: partyName, type: 'Cr', amountPaise: grandTotalPaise });
    return entries;
  }

  if (activeType === 'Credit Note') {
    // Sales Return: Dr Sales, Dr GST, Cr Party
    const salesLedger = ledgers.find((l) => l.groupId === 'grp_sales_accounts') || ledgers[0];
    const entries: VoucherEntry[] = [
      { id: generateId('ve'), ledgerId: salesLedger.id, ledgerName: 'Sales Return A/c', type: 'Dr', amountPaise: subtotalPaise }
    ];
    if (isInterState && igstPaise > 0) {
      entries.push({ id: generateId('ve'), ledgerId: igstLedger.id, ledgerName: igstLedger.name, type: 'Dr', amountPaise: igstPaise });
    } else {
      if (cgstPaise > 0) entries.push({ id: generateId('ve'), ledgerId: cgstLedger.id, ledgerName: cgstLedger.name, type: 'Dr', amountPaise: cgstPaise });
      if (sgstPaise > 0) entries.push({ id: generateId('ve'), ledgerId: sgstLedger.id, ledgerName: sgstLedger.name, type: 'Dr', amountPaise: sgstPaise });
    }
    entries.push({ id: generateId('ve'), ledgerId: partyLedgerId, ledgerName: partyName, type: 'Cr', amountPaise: grandTotalPaise });
    return entries;
  }

  if (activeType === 'Debit Note') {
    // Purchase Return: Dr Party, Cr Purchase, Cr GST
    const purLedger = ledgers.find((l) => l.groupId === 'grp_purchase_accounts') || ledgers[0];
    const entries: VoucherEntry[] = [
      { id: generateId('ve'), ledgerId: partyLedgerId, ledgerName: partyName, type: 'Dr', amountPaise: grandTotalPaise },
      { id: generateId('ve'), ledgerId: purLedger.id, ledgerName: 'Purchase Return A/c', type: 'Cr', amountPaise: subtotalPaise }
    ];
    if (isInterState && igstPaise > 0) {
      entries.push({ id: generateId('ve'), ledgerId: igstLedger.id, ledgerName: igstLedger.name, type: 'Cr', amountPaise: igstPaise });
    } else {
      if (cgstPaise > 0) entries.push({ id: generateId('ve'), ledgerId: cgstLedger.id, ledgerName: cgstLedger.name, type: 'Cr', amountPaise: cgstPaise });
      if (sgstPaise > 0) entries.push({ id: generateId('ve'), ledgerId: sgstLedger.id, ledgerName: sgstLedger.name, type: 'Cr', amountPaise: sgstPaise });
    }
    return entries;
  }

  return null;
}
