export interface ParsedFilterQuery {
  amountMinPaise?: number;
  amountMaxPaise?: number;
  voucherType?: string;
  party?: string;
  status?: string;
  textTerms: string[];
}

export function parseFilterQuery(input: string): ParsedFilterQuery {
  const result: ParsedFilterQuery = {
    textTerms: []
  };

  if (!input || !input.trim()) {
    return result;
  }

  // Tokens separated by spaces, but preserve quoted strings if any
  const regex = /(?:[^\s"']+|"[^"]*"|'[^']*')+/g;
  const tokens = input.match(regex) || [];

  for (const rawToken of tokens) {
    const token = rawToken.replace(/^["']|["']$/g, '').trim();
    if (!token) continue;

    // Check operators: amt>X, amt>=X, amt<X, amt<=X, amt=X
    const amtGtMatch = token.match(/^amt(?:>=|>)([\d.]+)/i);
    if (amtGtMatch) {
      const valRs = parseFloat(amtGtMatch[1]);
      if (!isNaN(valRs)) result.amountMinPaise = Math.round(valRs * 100);
      continue;
    }

    const amtLtMatch = token.match(/^amt(?:<=|<)([\d.]+)/i);
    if (amtLtMatch) {
      const valRs = parseFloat(amtLtMatch[1]);
      if (!isNaN(valRs)) result.amountMaxPaise = Math.round(valRs * 100);
      continue;
    }

    const amtEqMatch = token.match(/^amt:?([\d.]+)/i);
    if (amtEqMatch) {
      const valRs = parseFloat(amtEqMatch[1]);
      if (!isNaN(valRs)) {
        result.amountMinPaise = Math.round(valRs * 100);
        result.amountMaxPaise = Math.round(valRs * 100);
      }
      continue;
    }

    // type:sales
    const typeMatch = token.match(/^type:(.+)/i);
    if (typeMatch) {
      result.voucherType = typeMatch[1].trim();
      continue;
    }

    // party:sharma
    const partyMatch = token.match(/^party:(.+)/i);
    if (partyMatch) {
      result.party = partyMatch[1].trim();
      continue;
    }

    // status:cancelled | status:active
    const statusMatch = token.match(/^status:(.+)/i);
    if (statusMatch) {
      result.status = statusMatch[1].trim();
      continue;
    }

    // Otherwise standard search word
    result.textTerms.push(token.toLowerCase());
  }

  return result;
}

export function matchRowWithFilter(row: Record<string, any>, filter: ParsedFilterQuery): boolean {
  // Amount check
  if (filter.amountMinPaise !== undefined) {
    const rowAmt = row.amountPaise ?? row.debitPaise ?? row.creditPaise ?? row.totalAmountPaise ?? 0;
    if (rowAmt < filter.amountMinPaise) return false;
  }
  if (filter.amountMaxPaise !== undefined) {
    const rowAmt = row.amountPaise ?? row.debitPaise ?? row.creditPaise ?? row.totalAmountPaise ?? 0;
    if (rowAmt > filter.amountMaxPaise) return false;
  }

  // Voucher type check
  if (filter.voucherType) {
    const rowType = String(row.voucherType || '').toLowerCase();
    if (!rowType.includes(filter.voucherType.toLowerCase())) return false;
  }

  // Party check
  if (filter.party) {
    const rowParty = String(row.partyName || row.particulars || row.ledgerName || '').toLowerCase();
    if (!rowParty.includes(filter.party.toLowerCase())) return false;
  }

  // Status check
  if (filter.status) {
    const statusLow = filter.status.toLowerCase();
    if (statusLow === 'cancelled' && !row.isCancelled) return false;
    if (statusLow === 'active' && row.isCancelled) return false;
  }

  // Text terms check
  if (filter.textTerms.length > 0) {
    const rowValues = Object.values(row)
      .filter(v => typeof v === 'string' || typeof v === 'number')
      .map(v => String(v).toLowerCase());

    for (const term of filter.textTerms) {
      const match = rowValues.some(val => val.includes(term));
      if (!match) return false;
    }
  }

  return true;
}
