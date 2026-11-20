import type { SqliteDatabase } from '../types';
import * as fs from 'fs';
import * as path from 'path';

export function seedDefaults(db: SqliteDatabase): void {
  // 1. Units
  const insertUnit = db.prepare(`
    INSERT OR IGNORE INTO units (id, name, symbol, decimal_places)
    VALUES (?, ?, ?, ?)
  `);
  insertUnit.run('unit_pcs', 'Pieces', 'PCS', 0);
  insertUnit.run('unit_kgs', 'Kilograms', 'KGS', 3);
  insertUnit.run('unit_nos', 'Numbers', 'NOS', 0);
  insertUnit.run('unit_box', 'Boxes', 'BOX', 0);

  // 2. Godowns
  db.prepare(`
    INSERT OR IGNORE INTO godowns (id, name, is_default)
    VALUES (?, ?, 1)
  `).run('godown_main', 'Main Location');

  // 3. Voucher Types
  const insertVType = db.prepare(`
    INSERT OR IGNORE INTO voucher_types (id, name, category, numbering_method, next_number, is_default)
    VALUES (?, ?, ?, 'Auto', 1, 1)
  `);
  insertVType.run('vt_sales', 'Sales', 'Sales');
  insertVType.run('vt_purchase', 'Purchase', 'Purchase');
  insertVType.run('vt_payment', 'Payment', 'Payment');
  insertVType.run('vt_receipt', 'Receipt', 'Receipt');
  insertVType.run('vt_contra', 'Contra', 'Contra');
  insertVType.run('vt_journal', 'Journal', 'Journal');
}

export function loadAndInsertFormat(db: SqliteDatabase, formatRelativePath: string, templatesDir: string): string {
  const fullPath = path.join(templatesDir, formatRelativePath);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Format file not found at: ${fullPath}`);
  }

  const data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  const now = new Date().toISOString();

  db.prepare(`
    INSERT OR REPLACE INTO fs_formats (format_code, name, version, source_note, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(data.formatCode, data.name, data.version, data.sourceNote || null, now);

  const insertLine = db.prepare(`
    INSERT OR REPLACE INTO fs_lines (id, format_code, line_code, label, parent_line_code, section, sort_order, note_no, formula)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const line of data.lines) {
    const id = `fsl_${data.formatCode}_${line.lineCode}`;
    insertLine.run(
      id,
      data.formatCode,
      line.lineCode,
      line.label,
      line.parentLineCode || null,
      line.section,
      line.sortOrder || 0,
      line.noteNo || null,
      line.formula || null
    );
  }

  return data.formatCode;
}
