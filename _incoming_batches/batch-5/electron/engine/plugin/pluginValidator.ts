/**
 * pluginValidator.ts
 * ---------------------------------------------------------------------------
 * Declarative `.lekhaplugin.json` validator. NO code execution â€” the plugin
 * payload is parsed as JSON, then shape-validated against one of the four
 * capability schemas. Any field suggesting executable code (`eval`, `code`,
 * `Function`, `require`, `url`, `fetch`, `request`) is rejected.
 *
 * Defence layers:
 *  1. Byte size â‰¤ MAX_PLUGIN_BYTES (64 KB).
 *  2. Must parse as JSON (no code-as-string tricks).
 *  3. schemaVersion must be "1.0".
 *  4. capability must match payload.capability exactly.
 *  5. Prototype-pollution guard: `__proto__`, `constructor`, `prototype` are
 *     rejected at any depth (defeats JSON.parse `__proto__` injection).
 *  6. No forbidden code-execution keys (`eval`, `code`, `Function`,
 *     `require`, `url`, `fetch`, `request`).
 *  7. SQL capabilities (`custom_report`, `dashboard_kpi`) run every SQL
 *     through `pluginSqlGuard`.
 *  8. Voucher-rule operators are whitelist-checked; field/value types are
 *     primitive only.
 *
 * Returns a structured ValidationResult â€” never throws.
 * ---------------------------------------------------------------------------
 */
import { createHash } from 'node:crypto';
import { guardSql } from './pluginSqlGuard';
import {
  MAX_PLUGIN_BYTES,
  type PluginManifest,
  type PluginCapability,
  type ValidationIssue,
  type ValidationResult,
  type VoucherRuleCondition,
} from '../../../src/shared/pluginTypes';

const CAPABILITIES: PluginCapability[] = [
  'custom_report', 'voucher_rule', 'dashboard_kpi', 'export_template',
];

const FORBIDDEN_KEYS = [
  '__proto__', 'constructor', 'prototype',
  'eval', 'code', 'function', 'require', 'url', 'fetch', 'request',
];

const VOUCHER_OPERATORS = new Set([
  '==', '!=', '<', '<=', '>', '>=', 'in', 'not_in',
  'starts_with', 'ends_with', 'contains', 'and', 'or',
]);

const VOUCHER_TYPES = new Set([
  'Sales', 'Purchase', 'Payment', 'Receipt', 'Journal', 'Contra',
]);

function issue(
  code: string,
  path: string,
  message: string,
  severity: 'info' | 'warning' | 'danger' = 'danger',
): ValidationIssue {
  return { code, path, message, severity };
}

/** Recursively walk the parsed JSON, rejecting forbidden keys at any depth. */
function walkForbidden(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
): void {
  if (value === null || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      walkForbidden(value[i], `${path}[${i}]`, issues);
    }
    return;
  }
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.includes(k)) {
      issues.push(issue(
        'FORBIDDEN_KEY',
        `${path}.${k}`,
        `Forbidden key "${k}" (prototype pollution / code execution attempt).`,
      ));
    }
    walkForbidden(v, `${path}.${k}`, issues);
  }
}

function validateVoucherCondition(
  condition: unknown,
  path: string,
  issues: ValidationIssue[],
): void {
  if (!condition || typeof condition !== 'object') {
    issues.push(issue('INVALID_CONDITION', path, 'Condition must be an object.'));
    return;
  }
  const c = condition as VoucherRuleCondition;
  if (!VOUCHER_OPERATORS.has(c.op)) {
    issues.push(issue('INVALID_OPERATOR', `${path}.op`, `Operator "${String(c.op)}" is not allowed.`));
  }
  if (c.op === 'and' || c.op === 'or') {
    if (!Array.isArray(c.conditions) || c.conditions.length === 0) {
      issues.push(issue('INVALID_CONDITION', `${path}.conditions`, 'and/or requires a non-empty conditions array.'));
      return;
    }
    for (let i = 0; i < c.conditions.length; i++) {
      validateVoucherCondition(c.conditions[i], `${path}.conditions[${i}]`, issues);
    }
    return;
  }
  if (c.op === 'in' || c.op === 'not_in') {
    if (!Array.isArray(c.value)) {
      issues.push(issue('INVALID_CONDITION', `${path}.value`, `${c.op} requires an array value.`));
    }
    return;
  }
  // Binary operators require scalar value.
  if (c.value !== undefined) {
    const t = typeof c.value;
    if (t !== 'string' && t !== 'number' && t !== 'boolean') {
      issues.push(issue('INVALID_CONDITION', `${path}.value`, 'Value must be a primitive scalar.'));
    }
  }
}

/**
 * Validate a plugin payload (string or parsed object).
 */
export function validatePlugin(rawPayload: string | Uint8Array | unknown): ValidationResult {
  const issues: ValidationIssue[] = [];
  let rawString = '';
  let byteLength = 0;

  if (typeof rawPayload === 'string') {
    rawString = rawPayload;
    byteLength = Buffer.byteLength(rawPayload, 'utf8');
  } else if (rawPayload instanceof Uint8Array) {
    byteLength = rawPayload.byteLength;
    rawString = Buffer.from(rawPayload).toString('utf8');
  } else {
    // Already-parsed object passed by a caller (e.g. install flow).
    rawString = JSON.stringify(rawPayload);
    byteLength = Buffer.byteLength(rawString, 'utf8');
  }

  // 1) Byte size cap.
  if (byteLength > MAX_PLUGIN_BYTES) {
    issues.push(issue(
      'SIZE_EXCEEDS_MAX',
      '$.size',
      `Plugin payload is ${byteLength} bytes, exceeding the ${MAX_PLUGIN_BYTES}-byte cap.`,
    ));
  }

  // 2) Parse JSON.
  let parsed: unknown;
  try {
    parsed = typeof rawPayload === 'object' && !(rawPayload instanceof Uint8Array)
      ? rawPayload
      : JSON.parse(rawString);
  } catch {
    issues.push(issue(
      'INVALID_JSON',
      '$.json',
      'Payload is not valid JSON.',
    ));
    const hash = createHash('sha256').update(rawString).digest('hex');
    return { ok: false, issues, manifest: null, payloadHash: hash, byteLength };
  }

  // 3) Prototype-pollution / code-execution guard (walks every key at every depth).
  walkForbidden(parsed, '$', issues);
  if (issues.some((i) => i.code === 'FORBIDDEN_KEY')) {
    const hash = createHash('sha256').update(rawString).digest('hex');
    return { ok: false, issues, manifest: null, payloadHash: hash, byteLength };
  }

  // 4) Top-level shape.
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    issues.push(issue('INVALID_SHAPE', '$', 'Plugin must be a JSON object.'));
    const hash = createHash('sha256').update(rawString).digest('hex');
    return { ok: false, issues, manifest: null, payloadHash: hash, byteLength };
  }
  const root = parsed as Record<string, unknown>;

  if (root.schemaVersion !== '1.0') {
    issues.push(issue('INVALID_SCHEMA_VERSION', '$.schemaVersion', 'schemaVersion must be "1.0".'));
  }
  if (typeof root.name !== 'string' || root.name.trim() === '') {
    issues.push(issue('INVALID_NAME', '$.name', 'name must be a non-empty string.'));
  }
  if (typeof root.version !== 'string' || root.version.trim() === '') {
    issues.push(issue('INVALID_VERSION', '$.version', 'version must be a non-empty string.'));
  }
  if (!CAPABILITIES.includes(root.capability as PluginCapability)) {
    issues.push(issue('INVALID_CAPABILITY', '$.capability', `capability must be one of ${CAPABILITIES.join(', ')}.`));
  }

  const payload = root.payload as Record<string, unknown> | undefined;
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    issues.push(issue('MISSING_PAYLOAD', '$.payload', 'payload must be an object.'));
    const hash = createHash('sha256').update(rawString).digest('hex');
    return { ok: false, issues, manifest: null, payloadHash: hash, byteLength };
  }
  if (payload.capability !== root.capability) {
    issues.push(issue(
      'CAPABILITY_MISMATCH',
      '$.payload.capability',
      `payload.capability must equal the top-level capability (${String(root.capability)}).`,
    ));
  }

  // 5) Per-capability validation.
  const cap = root.capability as PluginCapability;
  if (cap === 'custom_report') {
    const sql = payload.sql;
    if (typeof sql !== 'string') {
      issues.push(issue('MISSING_SQL', '$.payload.sql', 'custom_report requires a string SQL.'));
    } else {
      const guard = guardSql(sql);
      for (const i of guard.issues) {
        issues.push(issue(i.code, '$.payload.sql', i.message));
      }
    }
    if (!Array.isArray(payload.columns) || payload.columns.length === 0) {
      issues.push(issue('MISSING_COLUMNS', '$.payload.columns', 'custom_report requires at least one column.'));
    }
  } else if (cap === 'dashboard_kpi') {
    if (typeof payload.sql !== 'string') {
      issues.push(issue('MISSING_SQL', '$.payload.sql', 'dashboard_kpi requires a string SQL.'));
    } else {
      const guard = guardSql(payload.sql);
      for (const i of guard.issues) {
        issues.push(issue(i.code, '$.payload.sql', i.message));
      }
    }
    if (typeof payload.title !== 'string' || payload.title.trim() === '') {
      issues.push(issue('MISSING_TITLE', '$.payload.title', 'dashboard_kpi requires a title.'));
    }
  } else if (cap === 'voucher_rule') {
    if (!Array.isArray(payload.voucherTypes) || payload.voucherTypes.length === 0) {
      issues.push(issue('MISSING_VOUCHER_TYPES', '$.payload.voucherTypes', 'voucher_rule requires voucherTypes.'));
    } else {
      for (const vt of payload.voucherTypes as unknown[]) {
        if (typeof vt !== 'string' || !VOUCHER_TYPES.has(vt)) {
          issues.push(issue('INVALID_VOUCHER_TYPE', '$.payload.voucherTypes', `Unknown voucher type "${String(vt)}".`));
        }
      }
    }
    validateVoucherCondition(payload.conditions, '$.payload.conditions', issues);
    if (!Array.isArray(payload.actions) || payload.actions.length === 0) {
      issues.push(issue('MISSING_ACTIONS', '$.payload.actions', 'voucher_rule requires at least one action.'));
    }
  } else if (cap === 'export_template') {
    if (!Array.isArray(payload.columns) || payload.columns.length === 0) {
      issues.push(issue('MISSING_COLUMNS', '$.payload.columns', 'export_template requires columns.'));
    }
  }

  const ok = !issues.some((i) => i.severity === 'danger');
  const hash = createHash('sha256').update(rawString).digest('hex');
  return {
    ok,
    issues,
    manifest: ok ? (root as unknown as PluginManifest) : null,
    payloadHash: hash,
    byteLength,
  };
}
