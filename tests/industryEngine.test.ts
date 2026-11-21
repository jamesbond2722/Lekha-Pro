import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import { runMigrations } from '../electron/db/migrationRunner';
import {
  loadIndustryManifests,
  getIndustryManifest,
  validateIndustryManifest,
  applyIndustryToCompany
} from '../electron/engine/industryEngine';
import {
  loadFeatureDefinitions,
  resolveFeatureDependencies,
  getFeatureFlags,
  isFeatureEnabled,
  requireFeature,
  resetFeaturesToIndustryDefault,
  setFeatureFlag,
  getCompanyProfile,
  setCompanyProfile
} from '../electron/engine/featureFlags';
import { loadAndInsertFormat } from '../electron/db/queries/seederHelpers';

describe('Phase 7: Industry Engine, Entity Registry, Statement Formats & Feature Flags (7.1-7.4)', () => {
  const templatesDir = path.resolve(__dirname, '../electron/templates');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');
  const testDbDir = path.resolve(__dirname, '../temp_test_phase7');
  const testDbPath = path.join(testDbDir, `phase7_test_${Date.now()}.lekha`);
  let db: any;

  beforeAll(() => {
    if (!fs.existsSync(testDbDir)) fs.mkdirSync(testDbDir, { recursive: true });
    db = new Database(testDbPath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    runMigrations(db, testDbPath, migrationsDir);
  });

  afterAll(() => {
    try {
      if (db) db.close();
      if (fs.existsSync(testDbDir)) fs.rmSync(testDbDir, { recursive: true, force: true });
    } catch {}
  });

  describe('Task 7.1: Entity Registry', () => {
    it('verifies all required entity types are present with required attributes', () => {
      const regPath = path.join(templatesDir, 'entity_registry.json');
      const registry = JSON.parse(fs.readFileSync(regPath, 'utf8'));

      const requiredEntities = [
        'PROPRIETORSHIP',
        'PARTNERSHIP',
        'LLP',
        'HUF',
        'CHARITABLE_TRUST',
        'EDU_TRUST',
        'SECTION_8',
        'COOP_SOCIETY',
        'HOUSING_SOCIETY',
        'PVT_LTD',
        'AOP_BOI',
        'INDIVIDUAL_PROFESSIONAL'
      ];

      for (const entKey of requiredEntities) {
        const ent = registry[entKey];
        expect(ent, `Entity ${entKey} must exist`).toBeDefined();
        expect(ent.coaTemplate, `Entity ${entKey} missing coaTemplate`).toBeTruthy();
        expect(ent.primaryFormat, `Entity ${entKey} missing primaryFormat`).toBeTruthy();
        expect(ent.capitalLabel, `Entity ${entKey} missing capitalLabel`).toBeTruthy();
        expect(typeof ent.partnerRecords, `Entity ${entKey} partnerRecords must be boolean`).toBe('boolean');
        expect(typeof ent.fundAccounting, `Entity ${entKey} fundAccounting must be boolean`).toBe('boolean');
        expect(ent.incomeTaxProfile, `Entity ${entKey} missing incomeTaxProfile`).toBeTruthy();
      }
    });
  });

  describe('Task 7.2: Statement Formats', () => {
    it('inserts trust_ie.json into fs_formats and fs_lines without error', () => {
      const formatCode = loadAndInsertFormat(db, 'formats/trust_ie.json', templatesDir);
      expect(formatCode).toBe('TRUST_IE');

      const lines = db.prepare('SELECT COUNT(*) as count FROM fs_lines WHERE format_code = ?').get('TRUST_IE') as any;
      expect(lines.count).toBeGreaterThan(15);
    });

    it('inserts society.json into fs_formats and fs_lines without error', () => {
      const formatCode = loadAndInsertFormat(db, 'formats/society.json', templatesDir);
      expect(formatCode).toBe('SOCIETY_COOP');

      const lines = db.prepare('SELECT COUNT(*) as count FROM fs_lines WHERE format_code = ?').get('SOCIETY_COOP') as any;
      expect(lines.count).toBeGreaterThan(15);
    });

    it('inserts schedule3.json into fs_formats and fs_lines without error', () => {
      const formatCode = loadAndInsertFormat(db, 'formats/schedule3.json', templatesDir);
      expect(formatCode).toBe('SCHEDULE_III');

      const lines = db.prepare('SELECT COUNT(*) as count FROM fs_lines WHERE format_code = ?').get('SCHEDULE_III') as any;
      expect(lines.count).toBeGreaterThan(15);
    });
  });

  describe('Task 7.3: Feature Registry & Flags', () => {
    it('loads features.json and validates feature definitions', () => {
      const features = loadFeatureDefinitions(templatesDir);
      expect(features.length).toBeGreaterThanOrEqual(20);

      const gstEinvoice = features.find((f) => f.key === 'gst_einvoice');
      expect(gstEinvoice).toBeDefined();
      expect(gstEinvoice?.dependsOn).toContain('gst');

      const studentFees = features.find((f) => f.key === 'student_fees');
      expect(studentFees).toBeDefined();
      expect(studentFees?.dependsOn).toContain('fund_accounting');
    });

    it('resolves feature dependencies correctly', () => {
      const features = loadFeatureDefinitions(templatesDir);
      const resolved = resolveFeatureDependencies(['gst_einvoice', 'batch_expiry'], features);

      expect(resolved).toContain('gst_einvoice');
      expect(resolved).toContain('gst');
      expect(resolved).toContain('batch_expiry');
      expect(resolved).toContain('inventory');
    });

    it('manages feature flags and company profile in database', () => {
      setCompanyProfile(db, {
        entityType: 'EDU_TRUST',
        industryKey: 'edu_trust',
        accountingBasis: 'cash',
        fyStartMonth: 4,
        gstRegistered: false
      });

      const profile = getCompanyProfile(db);
      expect(profile).not.toBeNull();
      expect(profile?.entityType).toBe('EDU_TRUST');
      expect(profile?.industryKey).toBe('edu_trust');
      expect(profile?.accountingBasis).toBe('cash');

      // Set feature with dependency
      setFeatureFlag(db, 'gst_einvoice', true, 'user', templatesDir);
      expect(isFeatureEnabled(db, 'gst_einvoice')).toBe(true);
      expect(isFeatureEnabled(db, 'gst')).toBe(true);

      const flags = getFeatureFlags(db);
      expect(flags['gst_einvoice'].source).toBe('user');
      expect(flags['gst'].source).toBe('dependency');

      // Disabling feature sets enabled=false but retains row (hiding UI, never hard deleting data)
      setFeatureFlag(db, 'gst_einvoice', false, 'user', templatesDir);
      expect(isFeatureEnabled(db, 'gst_einvoice')).toBe(false);

      const flagsAfter = getFeatureFlags(db);
      expect(flagsAfter['gst_einvoice'].enabled).toBe(false);
    });
  });

  describe('Task 7.4: Industry Manifests', () => {
    it('loads all 17 required industry manifests and validates schema', () => {
      const manifests = loadIndustryManifests(templatesDir);
      const expectedKeys = [
        'trader_wholesale',
        'retail_pos',
        'manufacturer',
        'service_professional',
        'restaurant',
        'clinic_hospital',
        'edu_trust',
        'edu_company_coaching',
        'charitable_ngo_temple',
        'housing_society_rwa',
        'real_estate_builder',
        'contractor',
        'transport',
        'pharma_distributor',
        'proprietor_generic',
        'partnership_generic',
        'custom'
      ];

      expect(Object.keys(manifests).length).toBeGreaterThanOrEqual(17);

      for (const key of expectedKeys) {
        const manifest = manifests[key];
        expect(manifest, `Manifest ${key} must exist`).toBeDefined();

        const val = validateIndustryManifest(manifest);
        expect(val.valid, `Manifest ${key} validation failed: ${val.errors.join(', ')}`).toBe(true);

        // Check coaPack path exists
        const coaPackPath = path.join(templatesDir, manifest.coaPack);
        expect(fs.existsSync(coaPackPath), `coaPack ${manifest.coaPack} must exist for ${key}`).toBe(true);
      }
    });

    it('applies industry manifest to company database atomically', () => {
      const res = applyIndustryToCompany(db, 'edu_trust', {
        entityType: 'EDU_TRUST',
        templatesDir,
        accountingBasis: 'cash'
      });

      expect(res.success).toBe(true);
      expect(res.enabledFeatures).toContain('fund_accounting');
      expect(res.enabledFeatures).toContain('student_fees');

      // Verify custom voucher types created
      const feeReceipt = db.prepare('SELECT * FROM voucher_types WHERE name = ?').get('Fee Receipt') as any;
      expect(feeReceipt).toBeDefined();
      expect(feeReceipt.category).toBe('Receipt');

      const donationReceipt = db.prepare('SELECT * FROM voucher_types WHERE name = ?').get('Donation Receipt') as any;
      expect(donationReceipt).toBeDefined();

      // Verify company profile updated
      const profile = getCompanyProfile(db);
      expect(profile?.industryKey).toBe('edu_trust');
      expect(profile?.accountingBasis).toBe('cash');
    });

    it('enforces requireFeature gating guard (Task 7.7)', () => {
      setFeatureFlag(db, 'payroll', true, 'user', templatesDir);
      expect(() => requireFeature(db, 'payroll')).not.toThrow();

      setFeatureFlag(db, 'payroll', false, 'user', templatesDir);
      expect(() => requireFeature(db, 'payroll')).toThrow(/disabled for this company/i);
    });

    it('resets feature flags to industry defaults (Task 7.6)', () => {
      setCompanyProfile(db, { industryKey: 'edu_trust' });
      const res = resetFeaturesToIndustryDefault(db, templatesDir);

      expect(res.success).toBe(true);
      expect(res.enabledFeatures).toContain('student_fees');
      expect(isFeatureEnabled(db, 'student_fees')).toBe(true);
      expect(isFeatureEnabled(db, 'payroll')).toBe(false);
    });
  });

  describe('Task 7.8: Curated Industry COA Packs', () => {
    const packs = [
      'coa/trader_wholesale.json',
      'coa/manufacturer.json',
      'coa/restaurant.json',
      'coa/clinic_hospital.json',
      'coa/real_estate_builder.json',
      'coa/transport.json'
    ];

    packs.forEach((packPath) => {
      it(`validates curated COA pack: ${packPath}`, () => {
        const fullPath = path.join(templatesDir, packPath);
        expect(fs.existsSync(fullPath)).toBe(true);
        const data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));

        expect(Array.isArray(data.groups)).toBe(true);
        expect(Array.isArray(data.ledgers)).toBe(true);
        expect(data.groups.length).toBeGreaterThanOrEqual(2);
        expect(data.ledgers.length).toBeGreaterThanOrEqual(8);

        for (const g of data.groups) {
          expect(g.name).toBeTruthy();
          expect(g.parent).toBeTruthy();
          expect(g.nature).toBeTruthy();
        }

        for (const l of data.ledgers) {
          expect(l.name).toBeTruthy();
          expect(l.group).toBeTruthy();
        }
      });
    });
  });
});
