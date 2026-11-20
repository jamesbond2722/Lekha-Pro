import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import type { SqliteDatabase, CompanySettingsRecord } from '../types';
import { runMigrations } from '../migrationRunner';
import { runCompanySelfCheck } from './companySelfCheck';
import { seedDefaults, loadAndInsertFormat } from './seederHelpers';

export interface PartnerInput {
  name: string;
  pan?: string;
  profitShareBp: number;
  interestRateBp?: number;
  agreedCapitalPaise?: number;
  remunerationTerms?: string;
}

export interface CreateCompanyOptions {
  filePath: string;
  companyName: string;
  tradeName?: string;
  gstin?: string;
  state: string;
  stateCode: string;
  panNumber?: string;
  address?: string;
  phone?: string;
  email?: string;
  financialYearStart: string;
  financialYearEnd: string;
  booksBeginningFrom: string;
  baseCurrencySymbol?: string;
  entityType: 'PROPRIETORSHIP' | 'PARTNERSHIP' | 'LLP' | 'HUF_AOP' | 'COMPANY' | 'TRUST';
  businessType: 'TRADING' | 'MANUFACTURING' | 'SERVICE' | 'RETAIL';
  icaiLevel: 'LEVEL_I' | 'LEVEL_II' | 'LEVEL_III' | 'LEVEL_IV';
  gstScheme: 'REGULAR' | 'COMPOSITION' | 'UNREGISTERED';
  partnerInterestPlacement?: 'FINANCE_COST' | 'APPROPRIATION';
  proprietorName?: string;
  partners?: PartnerInput[];
  templatesDir?: string;
  migrationsDir?: string;
}

function cleanupFailedDb(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    if (fs.existsSync(`${filePath}-wal`)) fs.unlinkSync(`${filePath}-wal`);
    if (fs.existsSync(`${filePath}-shm`)) fs.unlinkSync(`${filePath}-shm`);
  } catch (err) {
    console.error('Failed to clean up aborted company database:', err);
  }
}

export function seedCompanyDatabase(opts: CreateCompanyOptions): { success: boolean; filePath: string } {
  const templatesDir = opts.templatesDir || path.resolve(__dirname, '../../templates');
  const registryPath = path.join(templatesDir, 'entity_registry.json');
  if (!fs.existsSync(registryPath)) {
    throw new Error(`Entity registry not found at: ${registryPath}`);
  }

  const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
  const entityConfig = registry[opts.entityType];
  if (!entityConfig) {
    throw new Error(`Unknown entity type: ${opts.entityType}`);
  }
  if (entityConfig.status !== 'available') {
    throw new Error(`Entity type ${entityConfig.label || opts.entityType} is coming soon and not yet available.`);
  }

  // Ensure target folder exists
  const targetDir = path.dirname(opts.filePath);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  let db: SqliteDatabase | null = null;
  try {
    db = new Database(opts.filePath, { fileMustExist: false, timeout: 5000 });
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    db.pragma('synchronous = NORMAL');

    runMigrations(db, opts.filePath, opts.migrationsDir);

    const now = new Date().toISOString();
    const seedTransaction = db.transaction(() => {
      // 1. Company Settings
      db!.prepare(`
        INSERT OR REPLACE INTO settings (
          id, company_name, trade_name, gstin, state, state_code, pan_number,
          address, phone, email, financial_year_start, financial_year_end,
          books_beginning_from, base_currency_symbol, updated_at
        ) VALUES (
          'current', @companyName, @tradeName, @gstin, @state, @stateCode, @panNumber,
          @address, @phone, @email, @financialYearStart, @financialYearEnd,
          @booksBeginningFrom, @baseCurrencySymbol, CURRENT_TIMESTAMP
        )
      `).run({
        companyName: opts.companyName,
        tradeName: opts.tradeName || null,
        gstin: opts.gstin || null,
        state: opts.state,
        stateCode: opts.stateCode,
        panNumber: opts.panNumber || (opts.gstin && opts.gstin.length >= 12 ? opts.gstin.substring(2, 12) : null),
        address: opts.address || null,
        phone: opts.phone || null,
        email: opts.email || null,
        financialYearStart: opts.financialYearStart,
        financialYearEnd: opts.financialYearEnd,
        booksBeginningFrom: opts.booksBeginningFrom,
        baseCurrencySymbol: opts.baseCurrencySymbol || '₹'
      });

      // 2. Entity Profile
      db!.prepare(`
        INSERT OR REPLACE INTO entity_profile (
          id, entity_type, business_type, icai_level, gst_scheme,
          statement_format, partner_interest_placement, created_at, updated_at
        ) VALUES (
          'profile_main', ?, ?, ?, ?, ?, ?, ?, ?
        )
      `).run(
        opts.entityType,
        opts.businessType,
        opts.icaiLevel,
        opts.gstScheme,
        'ICAI_NCE',
        opts.partnerInterestPlacement || 'APPROPRIATION',
        now,
        now
      );

      // 3. Defaults (Units, Godowns, Voucher Types)
      seedDefaults(db!);

      // 4. Formats
      const primaryFormatCode = loadAndInsertFormat(db!, entityConfig.primaryFormat, templatesDir);
      if (entityConfig.secondaryFormats) {
        for (const secFmt of entityConfig.secondaryFormats) {
          loadAndInsertFormat(db!, secFmt, templatesDir);
        }
      }

      // 5. Account Groups (Base + Template + Entity)
      const groupMap = new Map<string, string>(); // Name -> ID
      const insertGroupStmt = db!.prepare(`
        INSERT INTO account_groups (
          id, name, parent_group_id, nature, affects_gross_profit,
          is_default, is_system, is_template, fs_line_code, maturity_class
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const insertGroup = (g: any, isSys: number, isTmpl: number) => {
        const id = `grp_${g.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
        const parentId = g.parent ? groupMap.get(g.parent) || null : null;
        insertGroupStmt.run(
          id,
          g.name,
          parentId,
          g.nature,
          g.affectsGrossProfit ? 1 : 0,
          1,
          isSys,
          isTmpl,
          g.fsLineCode || null,
          g.maturityClass || 'NA'
        );
        groupMap.set(g.name, id);
      };

      // Base groups (28 system groups)
      const baseGroups = JSON.parse(fs.readFileSync(path.join(templatesDir, entityConfig.baseGroups), 'utf8'));
      for (const g of baseGroups.filter((x: any) => !x.parent)) insertGroup(g, 1, 0);
      for (const g of baseGroups.filter((x: any) => x.parent)) insertGroup(g, 1, 0);

      // Template groups
      const templateGroups = JSON.parse(fs.readFileSync(path.join(templatesDir, entityConfig.templateGroups), 'utf8'));
      for (const g of templateGroups) insertGroup(g, 0, 1);

      // Entity template groups
      const entityTemplate = JSON.parse(fs.readFileSync(path.join(templatesDir, entityConfig.entityTemplate), 'utf8'));
      for (const g of entityTemplate.groups) insertGroup(g, 0, 1);

      // 6. Partners & Partner Ledgers (if applicable)
      const insertLedgerStmt = db!.prepare(`
        INSERT INTO ledgers (
          id, name, alias, group_id, opening_balance_paise, opening_balance_type,
          is_bank_or_cash, is_tax_ledger, tax_rate_percent, is_active,
          partner_id, partner_role, is_reserved, created_at, updated_at
        ) VALUES (?, ?, ?, ?, 0, 'Dr', ?, ?, 0, 1, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `);

      if (opts.entityType === 'PARTNERSHIP' && opts.partners && opts.partners.length > 0) {
        const insertPartnerStmt = db!.prepare(`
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

      // 7. Starter Ledgers
      for (const l of entityTemplate.ledgers) {
        // Business type = SERVICE skips Purchases and Stock-in-Hand
        if (opts.businessType === 'SERVICE' && (l.group === 'Purchase Accounts' || l.group === 'Stock-in-Hand')) {
          continue;
        }
        // Composition scheme skips individual GST ledgers except Composition Tax Payable
        if (opts.gstScheme === 'COMPOSITION' && l.group === 'Duties & Taxes' && l.name.includes('GST')) {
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
          null,
          groupId,
          isBankCash,
          isTax,
          null,
          l.partnerRole || 'NONE',
          l.isReserved ? 1 : 0
        );
      }

      // If Composition scheme, add Composition Tax Payable if not already added
      if (opts.gstScheme === 'COMPOSITION') {
        const dutiesGroupId = groupMap.get('Duties & Taxes');
        insertLedgerStmt.run('led_comp_tax', 'Composition Tax Payable', null, dutiesGroupId, 0, 1, null, 'NONE', 0);
      }

      // 8. Self-Check (Section 3A.4)
      const checkRes = runCompanySelfCheck(db!, primaryFormatCode);
      if (!checkRes.passed) {
        throw new Error(`Company self-check validation failed:\n${checkRes.errors.join('\n')}`);
      }

      // 9. Audit log entry
      db!.prepare(`
        INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by)
        VALUES (?, 'company_settings', 'current', 'create', ?, 'User')
      `).run(`aud_init_${Date.now()}`, JSON.stringify({ companyName: opts.companyName, entityType: opts.entityType }));
    });

    seedTransaction();
    return { success: true, filePath: opts.filePath };
  } catch (error: any) {
    if (db) {
      try { db.close(); } catch {}
    }
    cleanupFailedDb(opts.filePath);
    throw new Error(`Failed to create company: ${error?.message || String(error)}`);
  }
}
