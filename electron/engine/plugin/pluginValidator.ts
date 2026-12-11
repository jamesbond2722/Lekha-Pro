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
  'reminder_rule', 'import_mapper', 'gst_check',
];

const FORBIDDEN_KEYS = new Set([
  '__proto__', 'constructor', 'prototype',
  'eval', 'code', 'function', 'require', 'url', 'fetch', 'request',
]);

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

/** Parses JSON into null-prototype objects so __proto__ cannot mutate Object.prototype and stays visible as an own key. */
export function safeJsonParseNullProto(raw: string): unknown {
  return JSON.parse(raw, (_key, val) => {
    if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
      const safeObj = Object.create(null) as Record<string, unknown>;
      for (const k of Object.getOwnPropertyNames(val)) {
        Object.defineProperty(safeObj, k, {
          value: (val as Record<string, unknown>)[k],
          enumerable: true,
          configurable: true,
          writable: true,
        });
      }
      return safeObj;
    }
    return val;
  });
}

function walkForbidden(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
  depth = 0,
): void {
  if (depth > 25) {
    issues.push(issue('MAX_DEPTH_EXCEEDED', path, 'JSON nesting exceeds 25 levels.'));
    return;
  }
  if (value === null || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      walkForbidden(value[i], `${path}[${i}]`, issues, depth + 1);
    }
    return;
  }
  for (const k of Object.getOwnPropertyNames(value)) {
    if (FORBIDDEN_KEYS.has(k)) {
      issues.push(issue(
        'FORBIDDEN_KEY',
        `${path}.${k}`,
        `Forbidden key "${k}" (prototype pollution / code execution attempt).`,
      ));
    }
    walkForbidden((value as Record<string, unknown>)[k], `${path}.${k}`, issues, depth + 1);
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
  if (c.value !== undefined) {
    const t = typeof c.value;
    if (t !== 'string' && t !== 'number' && t !== 'boolean') {
      issues.push(issue('INVALID_CONDITION', `${path}.value`, 'Value must be a primitive scalar.'));
    }
  }
}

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
    rawString = JSON.stringify(rawPayload);
    byteLength = Buffer.byteLength(rawString, 'utf8');
  }

  if (byteLength > MAX_PLUGIN_BYTES) {
    issues.push(issue(
      'SIZE_EXCEEDS_MAX',
      '$.size',
      `Plugin payload is ${byteLength} bytes, exceeding the ${MAX_PLUGIN_BYTES}-byte cap.`,
    ));
  }

  let parsed: unknown;
  try {
    parsed = typeof rawPayload === 'object' && !(rawPayload instanceof Uint8Array)
      ? rawPayload
      : safeJsonParseNullProto(rawString);
  } catch {
    issues.push(issue(
      'INVALID_JSON',
      '$.json',
      'Payload is not valid JSON.',
    ));
    const hash = createHash('sha256').update(rawString).digest('hex');
    return { ok: false, issues, manifest: null, payloadHash: hash, byteLength };
  }

  walkForbidden(parsed, '$', issues);
  if (issues.some((i) => i.code === 'FORBIDDEN_KEY' || i.code === 'MAX_DEPTH_EXCEEDED')) {
    const hash = createHash('sha256').update(rawString).digest('hex');
    return { ok: false, issues, manifest: null, payloadHash: hash, byteLength };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    issues.push(issue('INVALID_SHAPE', '$', 'Plugin must be a JSON object.'));
    const hash = createHash('sha256').update(rawString).digest('hex');
    return { ok: false, issues, manifest: null, payloadHash: hash, byteLength };
  }
  const root = parsed as Record<string, unknown>;

  if (root.schemaVersion !== '1.0' && root.schemaVersion !== '1.1') {
    issues.push(issue('INVALID_SCHEMA_VERSION', '$.schemaVersion', 'schemaVersion must be "1.0" or "1.1".'));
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
  } else if (cap === 'reminder_rule' || cap === 'gst_check') {
    if (typeof payload.sql !== 'string') {
      issues.push(issue('MISSING_SQL', '$.payload.sql', `${cap} requires a string SQL.`));
    } else {
      const guard = guardSql(payload.sql);
      for (const i of guard.issues) {
        issues.push(issue(i.code, '$.payload.sql', i.message));
      }
    }
    if (typeof payload.title !== 'string' || payload.title.trim() === '') {
      issues.push(issue('MISSING_TITLE', '$.payload.title', `${cap} requires a non-empty title.`));
    }
  } else if (cap === 'import_mapper') {
    if (!payload.columnMap || typeof payload.columnMap !== 'object' || Array.isArray(payload.columnMap)) {
      issues.push(issue('MISSING_COLUMN_MAP', '$.payload.columnMap', 'import_mapper requires a columnMap object.'));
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
