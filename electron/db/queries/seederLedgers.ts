import type { SqliteDatabase } from '../types';
import type { CreateCompanyOptions } from './companySeeder';

export function seedPartnersAndLedgers(
  db: SqliteDatabase,
  opts: CreateCompanyOptions,
  entityTemplate: any,
  groupMap: Map<string, string>,
  now: string
): void {
  const insertLedgerStmt = db.prepare(`
    INSERT INTO ledgers (
      id, name, alias, group_id, opening_balance_paise, opening_balance_type,
      is_bank_or_cash, is_tax_ledger, tax_rate_percent, is_active,
      partner_id, partner_role, is_reserved, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 0, 'Dr', ?, ?, 0, 1, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `);

  if ((opts.entityType === 'PARTNERSHIP' || opts.entityType === 'LLP') && opts.partners && opts.partners.length > 0) {
    const insertPartnerStmt = db.prepare(`
      INSERT INTO partners (
        id, name, pan, profit_share_bp, interest_rate_bp, agreed_capital_paise,
        remuneration_terms, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);

    for (let i = 0; i < opts.partners.length; i++) {
      const p = opts.partners[i];
      const partnerId = `part_${i + 1}`;
      insertPartnerStmt.run(
        partnerId,
        p.name,
        p.pan || null,
        Math.round(p.profitShareBp),
        Math.round(p.interestRateBp || 0),
        Math.round(p.agreedCapitalPaise || 0),
        p.remunerationTerms || null,
        now,
        now
      );

      // Seed Capital, Current, Drawings ledgers for this partner
      insertLedgerStmt.run(`led_cap_${partnerId}`, `${p.name} Capital A/c`, null, groupMap.get("Partners' Capital Accounts"), 0, 0, partnerId, 'CAPITAL', 0);
      insertLedgerStmt.run(`led_cur_${partnerId}`, `${p.name} Current A/c`, null, groupMap.get("Partners' Current Accounts"), 0, 0, partnerId, 'CURRENT', 0);
      insertLedgerStmt.run(`led_drw_${partnerId}`, `${p.name} Drawings A/c`, null, groupMap.get("Partners' Drawings"), 0, 0, partnerId, 'DRAWINGS', 0);
    }
  }

  // Starter Ledgers from entityTemplate
  if (entityTemplate && entityTemplate.ledgers) {
    for (const l of entityTemplate.ledgers) {
      if (opts.businessType === 'SERVICE' && (l.group === 'Purchase Accounts' || l.group === 'Stock-in-Hand')) {
        continue;
      }
      // Without GST registration the tax ledgers are noise on day one; the user
      // can add them later if the business registers. Composition gets its own
      // single tax ledger below.
      const isGstLedger = l.group === 'Duties & Taxes';
      if ((opts.gstScheme === 'UNREGISTERED' || opts.gstScheme === 'COMPOSITION') && isGstLedger) {
        continue;
      }

      let ledgerName = l.name;
      if (opts.entityType === 'PROPRIETORSHIP' && opts.proprietorName && l.name === "Proprietor's Capital A/c") {
        ledgerName = `${opts.proprietorName} Capital A/c`;
      }

      const groupId = groupMap.get(l.group);
      if (!groupId) throw new Error(`Group not found for ledger ${ledgerName}: ${l.group}`);

      const isBankCash = l.group === 'Cash-in-Hand' || l.group === 'Bank Accounts' ? 1 : 0;
      const isTax = l.group === 'Duties & Taxes' ? 1 : 0;
      const lid = `led_${ledgerName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;

      insertLedgerStmt.run(
        lid,
        ledgerName,
        l.alias || null,
        groupId,
        isBankCash,
        isTax,
        null,
        l.partnerRole || 'NONE',
        l.isReserved ? 1 : 0
      );
    }
  }

  if (opts.gstScheme === 'COMPOSITION') {
    const dutiesGroupId = groupMap.get('Duties & Taxes');
    if (dutiesGroupId) {
      insertLedgerStmt.run('led_comp_tax', 'Composition Tax Payable', null, dutiesGroupId, 0, 1, null, 'NONE', 0);
    }
  }
}
