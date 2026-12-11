import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import { 
  seedCompanyDatabase, 
  deleteGroupQuery, 
  updateGroupQuery 
} from '../electron/db/queries';

describe('Company Seeder and Self-Check', () => {
  const testDir = path.resolve(__dirname, '../temp_test_db_seeder');
  const propDbPath = path.join(testDir, `test_proprietorship_${Date.now()}.lekha`);
  const partDbPath = path.join(testDir, `test_partnership_${Date.now()}.lekha`);
  const failDbPath = path.join(testDir, `test_fail_${Date.now()}.lekha`);

  beforeAll(() => {
    if (!fs.existsSync(testDir)) {
      fs.mkdirSync(testDir, { recursive: true });
    }
  });

  afterAll(() => {
    try {
      if (fs.existsSync(testDir)) {
        fs.rmSync(testDir, { recursive: true, force: true });
      }
    } catch {}
  });

  it('should seed a new Proprietorship company atomically and pass self-check', () => {
    const res = seedCompanyDatabase({
      filePath: propDbPath,
      companyName: 'Apex Traders',
      state: 'Maharashtra',
      stateCode: '27',
      financialYearStart: '2024-04-01',
      financialYearEnd: '2025-03-31',
      booksBeginningFrom: '2024-04-01',
      entityType: 'PROPRIETORSHIP',
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_IV',
      gstScheme: 'REGULAR',
      proprietorName: 'Ramesh Patel'
    });

    expect(res.success).toBe(true);
    expect(fs.existsSync(propDbPath)).toBe(true);

    const db = new Database(propDbPath);

    // 1. Exactly 28 system groups exist
    const sysCount = (db.prepare('SELECT COUNT(*) as c FROM account_groups WHERE is_system = 1').get() as any).c;
    expect(sysCount).toBe(28);

    // 2. Base + template + entity groups exist
    const totalGroups = (db.prepare('SELECT COUNT(*) as c FROM account_groups').get() as any).c;
    expect(totalGroups).toBeGreaterThanOrEqual(48);

    // 3. Proprietor Capital account was seeded
    const propCapLedger = db.prepare("SELECT * FROM ledgers WHERE name = 'Ramesh Patel Capital A/c'").get() as any;
    expect(propCapLedger).toBeDefined();

    // 4. Entity profile
    const profile = db.prepare('SELECT * FROM entity_profile').get() as any;
    expect(profile.entity_type).toBe('PROPRIETORSHIP');
    expect(profile.statement_format).toBe('ICAI_NCE');

    // 5. System groups protection
    const capGroup = db.prepare("SELECT * FROM account_groups WHERE name = 'Capital Account'").get() as any;
    expect(capGroup.is_system).toBe(1);

    // Deleting system group should be refused
    expect(() => deleteGroupQuery(db, capGroup.id)).toThrow('System groups cannot be deleted, only renamed or moved.');

    // Renaming system group is unlocked (while keeping delete protected)
    const renamedCap = updateGroupQuery(db, { id: capGroup.id, name: 'Renamed Capital' });
    expect(renamedCap.name).toBe('Renamed Capital');

    db.close();
  });

  it('should seed a Partnership company with partner records and partner ledgers', () => {
    const res = seedCompanyDatabase({
      filePath: partDbPath,
      companyName: 'Apex & Co Partners',
      state: 'Gujarat',
      stateCode: '24',
      financialYearStart: '2024-04-01',
      financialYearEnd: '2025-03-31',
      booksBeginningFrom: '2024-04-01',
      entityType: 'PARTNERSHIP',
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_III',
      gstScheme: 'REGULAR',
      partners: [
        { name: 'Amit Shah', profitShareBp: 6000, agreedCapitalPaise: 60000000 },
        { name: 'Bhavin Patel', profitShareBp: 4000, agreedCapitalPaise: 40000000 }
      ]
    });

    expect(res.success).toBe(true);
    expect(fs.existsSync(partDbPath)).toBe(true);

    const db = new Database(partDbPath);

    // 1. Partners table
    const partners = db.prepare('SELECT * FROM partners ORDER BY profit_share_bp DESC').all() as any[];
    expect(partners.length).toBe(2);
    expect(partners[0].name).toBe('Amit Shah');
    expect(partners[0].profit_share_bp).toBe(6000);
    expect(partners[1].name).toBe('Bhavin Patel');
    expect(partners[1].profit_share_bp).toBe(4000);

    // 2. Partner ledgers created (Capital, Current, Drawings)
    const amitCap = db.prepare("SELECT * FROM ledgers WHERE name = 'Amit Shah Capital A/c'").get() as any;
    expect(amitCap).toBeDefined();
    expect(amitCap.partner_role).toBe('CAPITAL');
    expect(amitCap.partner_id).toBe(partners[0].id);

    const bhavinCur = db.prepare("SELECT * FROM ledgers WHERE name = 'Bhavin Patel Current A/c'").get() as any;
    expect(bhavinCur).toBeDefined();
    expect(bhavinCur.partner_role).toBe('CURRENT');
    expect(bhavinCur.partner_id).toBe(partners[1].id);

    // 3. Format lines loaded
    const linesCount = (db.prepare('SELECT COUNT(*) as c FROM fs_lines WHERE format_code = ?').get('ICAI_NCE') as any).c;
    expect(linesCount).toBeGreaterThan(30);

    db.close();
  });

  it('should refuse to create company if entity status is coming_soon', () => {
    if (fs.existsSync(failDbPath)) fs.unlinkSync(failDbPath);
    const tmpTemplates = path.join(__dirname, `../tmp_templates_cs_${Date.now()}`);
    fs.cpSync(path.resolve(__dirname, '../electron/templates'), tmpTemplates, { recursive: true });
    const regPath = path.join(tmpTemplates, 'entity_registry.json');
    const reg = JSON.parse(fs.readFileSync(regPath, 'utf8'));
    reg.FUTURE_ENTITY = { ...reg.PROPRIETORSHIP, id: 'FUTURE_ENTITY', status: 'coming_soon', entityTemplate: null };
    fs.writeFileSync(regPath, JSON.stringify(reg, null, 2));

    try {
      expect(() => {
        seedCompanyDatabase({
          filePath: failDbPath,
          companyName: 'Future Entity',
          state: 'Maharashtra',
          stateCode: '27',
          financialYearStart: '2024-04-01',
          financialYearEnd: '2025-03-31',
          booksBeginningFrom: '2024-04-01',
          entityType: 'FUTURE_ENTITY' as any,
          businessType: 'SERVICE',
          icaiLevel: 'LEVEL_IV',
          gstScheme: 'REGULAR',
          templatesDir: tmpTemplates
        });
      }).toThrow(/coming soon/i);
      expect(fs.existsSync(failDbPath)).toBe(false);
    } finally {
      fs.rmSync(tmpTemplates, { recursive: true, force: true });
    }
  });

  it('should clean up and leave no company file if an error occurs during seeding', () => {
    if (fs.existsSync(failDbPath)) fs.unlinkSync(failDbPath);
    expect(() => {
      seedCompanyDatabase({
        filePath: failDbPath,
        companyName: 'Error Co',
        state: 'Maharashtra',
        stateCode: '27',
        financialYearStart: '2024-04-01',
        financialYearEnd: '2025-03-31',
        booksBeginningFrom: '2024-04-01',
        entityType: 'PROPRIETORSHIP',
        businessType: 'TRADING',
        icaiLevel: 'LEVEL_IV',
        gstScheme: 'REGULAR',
        templatesDir: 'c:/non_existent_folder_xyz'
      });
    }).toThrow();

    // Verification: Atomic failure leaves NO half-made file behind!
    expect(fs.existsSync(failDbPath)).toBe(false);
  });
});
