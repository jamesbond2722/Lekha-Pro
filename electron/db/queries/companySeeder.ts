import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import type { SqliteDatabase } from '../types';
import { getAssetPath } from '../assetPaths';
import { runMigrations } from '../migrationRunner';
import { runCompanySelfCheck } from './companySelfCheck';
import { seedDefaults, loadAndInsertFormat } from './seederHelpers';
import { seedPartnersAndLedgers } from './seederLedgers';
import { ensureDefaultLedgers } from '../../engine/defaultLedgers';
import { applyIndustryToCompany } from '../../engine/industryEngine';
import { ensureFinancialYearForDate, getFyForIsoDate } from '../../engine/fyHelper';
import { applyCompanySecurityLock } from '../../engine/companyStorage';
import { seedCompanySecurityOnCreate } from '../../engine/companyUsersEngine';

export interface PartnerInput {
  name: string;
  pan?: string;
  profitShareBp: number;
  interestRateBp?: number;
  agreedCapitalPaise?: number;
  remunerationTerms?: string;
}

export type EntityType =
  | 'PROPRIETORSHIP'
  | 'PARTNERSHIP'
  | 'LLP'
  | 'HUF'
  | 'CHARITABLE_TRUST'
  | 'EDU_TRUST'
  | 'SECTION_8'
  | 'COOP_SOCIETY'
  | 'HOUSING_SOCIETY'
  | 'PVT_LTD'
  | 'AOP_BOI'
  | 'INDIVIDUAL_PROFESSIONAL'
  | 'COMPANY'
  | 'TRUST'
  | 'HUF_AOP';

export interface CreateCompanyOptions {
  filePath: string;
  saveFolder?: string;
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
  entityType: EntityType;
  industryKey?: string;
  accountingBasis?: 'accrual' | 'cash' | 'mixed';
  customFeatures?: string[];
  businessType: 'TRADING' | 'MANUFACTURING' | 'SERVICE' | 'RETAIL';
  icaiLevel: 'LEVEL_I' | 'LEVEL_II' | 'LEVEL_III' | 'LEVEL_IV';
  gstScheme: 'REGULAR' | 'COMPOSITION' | 'UNREGISTERED';
  partnerInterestPlacement?: 'FINANCE_COST' | 'APPROPRIATION';
  proprietorName?: string;
  partners?: PartnerInput[];
  companyUsername?: string;
  companyPassword?: string;
  passwordHint?: string;
  templatesDir?: string;
  migrationsDir?: string;
  /**
   * Used only by the readiness check: it must be able to try a type that is
   * currently marked coming soon, otherwise the type could never be promoted.
   */
  allowUnprovenEntity?: boolean;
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
  const templatesDir = opts.templatesDir || getAssetPath('templates');
  const registryPath = path.join(templatesDir, 'entity_registry.json');
  if (!fs.existsSync(registryPath)) {
    throw new Error(`Entity registry not found at: ${registryPath}`);
  }

  const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
  const entityConfig = registry[opts.entityType];
  if (!entityConfig) {
    throw new Error(`Unknown entity type: ${opts.entityType}`);
  }
  const provenStatuses = ['available', 'ready', 'partly_ready'];
  if (!opts.allowUnprovenEntity && !provenStatuses.includes(entityConfig.status)) {
    throw new Error(`Entity type ${entityConfig.label || opts.entityType} is coming soon and not yet available.`);
  }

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
      // 0. Formats. The primary format decides the statement layout, so the
      // profile stores the code that was actually loaded (Schedule III for a
      // company, Trust format for a trust, ICAI non-corporate otherwise).
      const primaryFormatCode = loadAndInsertFormat(db!, entityConfig.primaryFormat, templatesDir);
      if (entityConfig.secondaryFormats) {
        for (const secFmt of entityConfig.secondaryFormats) {
          loadAndInsertFormat(db!, secFmt, templatesDir);
        }
      }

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
        primaryFormatCode,
        opts.partnerInterestPlacement || 'APPROPRIATION',
        now,
        now
      );

      // 3. Defaults (Units, Godowns, Voucher Types) & real initial Financial Year
      seedDefaults(db!);
      if (opts.financialYearStart) {
        const initialFy = getFyForIsoDate(opts.financialYearStart);
        if (initialFy.id !== 'fy_2024_25') {
          db!.prepare(`DELETE FROM financial_years WHERE id = 'fy_2024_25'`).run();
        }
        ensureFinancialYearForDate(db!, opts.financialYearStart);
      }

      // 4. Formats were loaded first so the profile could store the real code.
      // 5. Account Groups (Base + Template + Entity)
      const formatMapPath = path.join(templatesDir, 'coa/format_group_map.json');
      const allFormatMaps: Record<string, Record<string, string>> = fs.existsSync(formatMapPath)
        ? JSON.parse(fs.readFileSync(formatMapPath, 'utf8'))
        : {};
      const formatGroupMap = allFormatMaps[primaryFormatCode] || {};

      const groupMap = new Map<string, string>();
      const insertGroupStmt = db!.prepare(`
        INSERT INTO account_groups (
          id, name, parent_group_id, nature, affects_gross_profit,
          is_default, is_system, is_template, fs_line_code, maturity_class
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const insertGroup = (g: any, isSys: number, isTmpl: number, useFormatMap = true) => {
        const id = `grp_${g.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
        const parentId = g.parent ? groupMap.get(g.parent) || null : null;
        const resolvedFsLine =
          g.name === 'Suspense A/c'
            ? null
            : useFormatMap && formatGroupMap[g.name]
              ? formatGroupMap[g.name]
              : g.fsLineCode || null;
        insertGroupStmt.run(
          id,
          g.name,
          parentId,
          g.nature,
          g.affectsGrossProfit ? 1 : 0,
          1,
          isSys,
          isTmpl,
          resolvedFsLine,
          g.maturityClass || 'NA'
        );
        groupMap.set(g.name, id);
      };

      const baseGroups = JSON.parse(fs.readFileSync(path.join(templatesDir, entityConfig.baseGroups), 'utf8'));
      for (const g of baseGroups.filter((x: any) => !x.parent)) insertGroup(g, 1, 0, true);
      for (const g of baseGroups.filter((x: any) => x.parent)) insertGroup(g, 1, 0, true);

      const templateGroups = JSON.parse(fs.readFileSync(path.join(templatesDir, entityConfig.templateGroups), 'utf8'));
      for (const g of templateGroups) insertGroup(g, 0, 1, true);

      const entityTemplate = JSON.parse(fs.readFileSync(path.join(templatesDir, entityConfig.entityTemplate), 'utf8'));
      for (const g of entityTemplate.groups) insertGroup(g, 0, 1, false);

      // 6 & 7. Partners & Starter Ledgers
      seedPartnersAndLedgers(db!, opts, entityTemplate, groupMap, now);
      ensureDefaultLedgers(db!);

      // 8. Apply Industry Manifest (Phase 7.4)
      const indKey = opts.industryKey || (
        opts.entityType === 'PARTNERSHIP' || opts.entityType === 'LLP' ? 'partnership_generic' :
        opts.entityType === 'EDU_TRUST' ? 'edu_trust' :
        opts.entityType === 'CHARITABLE_TRUST' || opts.entityType === 'SECTION_8' || opts.entityType === 'TRUST' ? 'charitable_ngo_temple' :
        opts.entityType === 'HOUSING_SOCIETY' || opts.entityType === 'COOP_SOCIETY' ? 'housing_society_rwa' :
        opts.entityType === 'INDIVIDUAL_PROFESSIONAL' ? 'service_professional' :
        opts.entityType === 'PVT_LTD' || opts.entityType === 'COMPANY' ? 'trader_wholesale' :
        'proprietor_generic'
      );
      applyIndustryToCompany(db!, indKey, {
        entityType: opts.entityType,
        templatesDir,
        accountingBasis: opts.accountingBasis || 'accrual',
        gstRegistered: opts.gstScheme !== 'UNREGISTERED',
        gstScheme: opts.gstScheme,
        pan: opts.panNumber,
        stateCode: opts.stateCode,
        customFeatures: opts.customFeatures
      });

      // 9. Per-company credentials stored strictly inside this .lekha file
      seedCompanySecurityOnCreate(db!, {
        proprietorName: opts.proprietorName,
        companyUsername: opts.companyUsername,
        companyPassword: opts.companyPassword,
        passwordHint: opts.passwordHint,
        now,
        applyVaultLock: applyCompanySecurityLock
      });

      // 10. Self-Check (Section 3A.4)
      const checkRes = runCompanySelfCheck(db!, primaryFormatCode);
      if (!checkRes.passed) {
        throw new Error(`Company self-check validation failed:\n${checkRes.errors.join('\n')}`);
      }

      // 10. Audit log entry
      db!.prepare(`
        INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by)
        VALUES (?, 'company_settings', 'current', 'create', ?, 'User')
      `).run(`aud_init_${Date.now()}`, JSON.stringify({ companyName: opts.companyName, entityType: opts.entityType, industry: indKey }));
    });

    seedTransaction();
    try { db.pragma('wal_checkpoint(TRUNCATE)'); } catch {}
    db.close();
    db = null;
    return { success: true, filePath: opts.filePath };
  } catch (error: any) {
    if (db) {
      try { db.close(); } catch {}
    }
    cleanupFailedDb(opts.filePath);
    throw new Error(`Failed to create company: ${error?.message || String(error)}`);
  }
}
