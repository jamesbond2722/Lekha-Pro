/**
 * LekhaPro: Canonical JSON Serializer & Diff Engine for Audit Log
 * Rule 1.1: Integer paise and milli.
 * Rule 1.2: Strictly < 300 lines.
 * 
 * Spec:
 * - Deterministic JSON with sorted keys
 * - Amounts and quantities preserved as integers
 * - Null and empty string ("") treated identically (normalized to null)
 * - Undefined stripped
 * - Deep diff computation by stable line IDs
 */

export type Primitive = string | number | boolean | null;

/**
 * Normalizes a value recursively:
 * - Treats "" and null as null
 * - Omits undefined
 * - Sorts object keys alphabetically
 * - Sorts arrays of line items by stable ID (id, line_no, or entry_index) if present
 */
export function normalizeCanonicalValue(val: any): any {
  if (val === undefined) {
    return null;
  }
  if (val === null || val === '') {
    return null;
  }
  if (typeof val === 'number') {
    // Keep numbers exact; integers preserved
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val === 'boolean' || typeof val === 'string') {
    return val;
  }
  if (Array.isArray(val)) {
    const normalizedArray = val.map(normalizeCanonicalValue);
    // If array items have stable IDs, keep them stable
    const hasStableId = normalizedArray.every(
      (item) => item && typeof item === 'object' && ('id' in item || 'line_no' in item || 'entry_index' in item)
    );
    if (hasStableId) {
      return [...normalizedArray].sort((a, b) => {
        const idA = String(a.id ?? a.line_no ?? a.entry_index ?? '');
        const idB = String(b.id ?? b.line_no ?? b.entry_index ?? '');
        return idA.localeCompare(idB);
      });
    }
    return normalizedArray;
  }
  if (typeof val === 'object') {
    const sortedKeys = Object.keys(val).sort();
    const result: Record<string, any> = {};
    for (const key of sortedKeys) {
      const normalized = normalizeCanonicalValue(val[key]);
      // Normalize null/empty keys uniformly
      result[key] = normalized;
    }
    return result;
  }
  return String(val);
}

/**
 * Produces deterministic, sorted canonical JSON string.
 */
export function canonicalJson(obj: any): string {
  const normalized = normalizeCanonicalValue(obj);
  return JSON.stringify(normalized);
}

export interface FieldDiff {
  before: any;
  after: any;
}

export type DiffResult = Record<string, FieldDiff>;

/**
 * Computes deep differences between previous and current objects.
 * Returns null if there are zero differences.
 */
export function computeJsonDiff(
  prev: any,
  curr: any,
  pathPrefix: string = ''
): DiffResult | null {
  const normPrev = normalizeCanonicalValue(prev);
  const normCurr = normalizeCanonicalValue(curr);

  // Quick equality check
  if (JSON.stringify(normPrev) === JSON.stringify(normCurr)) {
    return null;
  }

  const diffs: DiffResult = {};

  // Compare primitives or type changes
  if (
    normPrev === null ||
    normCurr === null ||
    typeof normPrev !== 'object' ||
    typeof normCurr !== 'object' ||
    Array.isArray(normPrev) !== Array.isArray(normCurr)
  ) {
    diffs[pathPrefix || 'root'] = { before: normPrev, after: normCurr };
    return diffs;
  }

  // Compare arrays
  if (Array.isArray(normPrev) && Array.isArray(normCurr)) {
    const hasStableId =
      normPrev.every((item) => item && typeof item === 'object' && ('id' in item || 'entry_index' in item)) &&
      normCurr.every((item) => item && typeof item === 'object' && ('id' in item || 'entry_index' in item));

    if (hasStableId) {
      const prevMap = new Map<string, any>();
      const currMap = new Map<string, any>();

      for (const item of normPrev) {
        prevMap.set(String(item.id ?? item.entry_index), item);
      }
      for (const item of normCurr) {
        currMap.set(String(item.id ?? item.entry_index), item);
      }

      const allIds = new Set([...prevMap.keys(), ...currMap.keys()]);
      for (const id of allIds) {
        const itemBefore = prevMap.get(id) ?? null;
        const itemAfter = currMap.get(id) ?? null;
        const itemPath = pathPrefix ? `${pathPrefix}[${id}]` : `[${id}]`;
        const itemDiff = computeJsonDiff(itemBefore, itemAfter, itemPath);
        if (itemDiff) {
          Object.assign(diffs, itemDiff);
        }
      }
      return Object.keys(diffs).length > 0 ? diffs : null;
    }

    // Fallback index-based array diff
    const maxLen = Math.max(normPrev.length, normCurr.length);
    for (let i = 0; i < maxLen; i++) {
      const itemPath = pathPrefix ? `${pathPrefix}[${i}]` : `[${i}]`;
      const itemDiff = computeJsonDiff(normPrev[i] ?? null, normCurr[i] ?? null, itemPath);
      if (itemDiff) {
        Object.assign(diffs, itemDiff);
      }
    }
    return Object.keys(diffs).length > 0 ? diffs : null;
  }

  // Compare objects
  const allKeys = new Set([...Object.keys(normPrev), ...Object.keys(normCurr)]);
  for (const key of allKeys) {
    const valPrev = normPrev[key] ?? null;
    const valCurr = normCurr[key] ?? null;
    const currentPath = pathPrefix ? `${pathPrefix}.${key}` : key;

    const childDiff = computeJsonDiff(valPrev, valCurr, currentPath);
    if (childDiff) {
      Object.assign(diffs, childDiff);
    }
  }

  return Object.keys(diffs).length > 0 ? diffs : null;
}
