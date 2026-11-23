import type { SqliteDatabase } from '../types';

export interface UnitRecord {
  id: string;
  name: string;
  symbol: string;
  formal_name?: string | null;
  decimal_places: number;
  is_compound: number;
  first_unit_id?: string | null;
  first_unit_symbol?: string | null;
  conversion_factor?: number | null;
  second_unit_id?: string | null;
  second_unit_symbol?: string | null;
  created_at?: string;
}

export function getAllUnitsQuery(db: SqliteDatabase): UnitRecord[] {
  return db.prepare(`
    SELECT 
      u.*,
      u1.symbol AS first_unit_symbol,
      u2.symbol AS second_unit_symbol
    FROM units u
    LEFT JOIN units u1 ON u.first_unit_id = u1.id
    LEFT JOIN units u2 ON u.second_unit_id = u2.id
    ORDER BY u.is_compound ASC, u.name ASC
  `).all() as UnitRecord[];
}

export function getUnitByIdQuery(db: SqliteDatabase, id: string): UnitRecord | null {
  const row = db.prepare(`
    SELECT 
      u.*,
      u1.symbol AS first_unit_symbol,
      u2.symbol AS second_unit_symbol
    FROM units u
    LEFT JOIN units u1 ON u.first_unit_id = u1.id
    LEFT JOIN units u2 ON u.second_unit_id = u2.id
    WHERE u.id = ?
  `).get(id) as UnitRecord | undefined;
  return row || null;
}

export function insertUnitQuery(
  db: SqliteDatabase,
  params: {
    id?: string;
    name: string;
    symbol: string;
    formal_name?: string | null;
    decimal_places?: number;
    is_compound?: number;
    first_unit_id?: string | null;
    conversion_factor?: number;
    second_unit_id?: string | null;
  }
): UnitRecord {
  const name = params.name.trim();
  const symbol = params.symbol.trim();
  if (!name || !symbol) {
    throw new Error('Unit name and symbol are required.');
  }

  const existing = db.prepare('SELECT id FROM units WHERE LOWER(symbol) = LOWER(?)').get(symbol);
  if (existing) {
    throw new Error(`Unit with symbol "${symbol}" already exists.`);
  }

  const isCompound = params.is_compound ? 1 : 0;
  const firstUnitId = params.first_unit_id || null;
  const secondUnitId = params.second_unit_id || null;
  const conversionFactor = params.conversion_factor || 1;

  if (isCompound) {
    if (!firstUnitId || !secondUnitId) {
      throw new Error('Compound units require both a first unit and a second unit.');
    }
    if (firstUnitId === secondUnitId) {
      throw new Error('First unit and second unit cannot be the same in a compound unit.');
    }
    if (conversionFactor <= 1) {
      throw new Error('Conversion factor for compound units must be greater than 1.');
    }
  }

  const id = params.id?.trim() || `unit_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;

  db.prepare(`
    INSERT INTO units (
      id, name, symbol, formal_name, decimal_places,
      is_compound, first_unit_id, conversion_factor, second_unit_id, created_at
    ) VALUES (
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, CURRENT_TIMESTAMP
    )
  `).run(
    id,
    name,
    symbol,
    params.formal_name?.trim() || null,
    params.decimal_places || 0,
    isCompound,
    firstUnitId,
    conversionFactor,
    secondUnitId
  );

  return getUnitByIdQuery(db, id)!;
}

export function updateUnitQuery(
  db: SqliteDatabase,
  params: {
    id: string;
    name: string;
    symbol: string;
    formal_name?: string | null;
    decimal_places?: number;
  }
): UnitRecord {
  const existing = getUnitByIdQuery(db, params.id);
  if (!existing) {
    throw new Error(`Unit "${params.id}" not found.`);
  }

  const name = params.name.trim();
  const symbol = params.symbol.trim();

  if (symbol.toLowerCase() !== existing.symbol.toLowerCase()) {
    const duplicate = db.prepare('SELECT id FROM units WHERE LOWER(symbol) = LOWER(?) AND id != ?').get(symbol, params.id);
    if (duplicate) {
      throw new Error(`Unit symbol "${symbol}" already exists.`);
    }
  }

  db.prepare(`
    UPDATE units SET
      name = ?,
      symbol = ?,
      formal_name = ?,
      decimal_places = ?
    WHERE id = ?
  `).run(
    name,
    symbol,
    params.formal_name !== undefined ? (params.formal_name?.trim() || null) : existing.formal_name,
    params.decimal_places !== undefined ? params.decimal_places : existing.decimal_places,
    existing.id
  );

  return getUnitByIdQuery(db, existing.id)!;
}

export function deleteUnitQuery(db: SqliteDatabase, id: string): { success: boolean } {
  const existing = getUnitByIdQuery(db, id);
  if (!existing) {
    throw new Error(`Unit "${id}" not found.`);
  }

  // 1. Check if stock items use this unit
  const itemCount = (db.prepare('SELECT COUNT(*) as count FROM stock_items WHERE unit_id = ?').get(id) as { count: number }).count;
  if (itemCount > 0) {
    throw new Error(`Cannot delete unit "${existing.symbol}": it is assigned to ${itemCount} stock item(s).`);
  }

  // 2. Check if referenced by compound units
  const compoundRef = (db.prepare('SELECT COUNT(*) as count FROM units WHERE first_unit_id = ? OR second_unit_id = ?').get(id, id) as { count: number }).count;
  if (compoundRef > 0) {
    throw new Error(`Cannot delete unit "${existing.symbol}": it is part of a compound unit definition.`);
  }

  db.prepare('DELETE FROM units WHERE id = ?').run(id);
  return { success: true };
}
