import type { SqliteDatabase } from '../db/types';

export interface ScanItemAliasInput {
  supplierGstin?: string;
  rawText: string;
  targetKind: 'stock' | 'ledger';
  targetId: string;
  targetName: string;
}

export function saveScanItemAlias(db: SqliteDatabase, input: ScanItemAliasInput): { ok: boolean } {
  const normalized = input.rawText.trim().toLowerCase();
  if (!normalized || !input.targetId) return { ok: false };
  const gstin = (input.supplierGstin || '').trim().toUpperCase();
  db.prepare(`
    INSERT INTO scan_item_aliases (id, supplier_gstin, raw_text, normalized_text, target_kind, target_id, target_name)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(supplier_gstin, normalized_text) DO UPDATE SET
      target_kind = excluded.target_kind,
      target_id = excluded.target_id,
      target_name = excluded.target_name,
      use_count = scan_item_aliases.use_count + 1,
      updated_at = datetime('now')
  `).run(
    `alias_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    gstin,
    input.rawText.trim(),
    normalized,
    input.targetKind,
    input.targetId,
    input.targetName.trim(),
  );
  return { ok: true };
}

export function listScanItemAliases(db: SqliteDatabase, supplierGstin?: string) {
  const gstin = (supplierGstin || '').trim().toUpperCase();
  if (gstin) {
    return db.prepare(`
      SELECT id, supplier_gstin AS supplierGstin, raw_text AS rawText, normalized_text AS normalizedText,
             target_kind AS targetKind, target_id AS targetId, target_name AS targetName, use_count AS useCount
      FROM scan_item_aliases
      WHERE supplier_gstin = ? OR supplier_gstin = ''
      ORDER BY use_count DESC, updated_at DESC
    `).all(gstin);
  }
  return db.prepare(`
    SELECT id, supplier_gstin AS supplierGstin, raw_text AS rawText, normalized_text AS normalizedText,
           target_kind AS targetKind, target_id AS targetId, target_name AS targetName, use_count AS useCount
    FROM scan_item_aliases
    ORDER BY use_count DESC, updated_at DESC
    LIMIT 200
  `).all();
}
