/**
 * pluginTypes.ts
 * ---------------------------------------------------------------------------
 * Shared types for the declarative plugin system. Strictly typed; NO runtime
 * code execution paths exist in the type system. Every plugin is a
 * `.lekhaplugin.json` payload â‰¤ 64 KB that conforms to one of four
 * capability shapes.
 * ---------------------------------------------------------------------------
 */

export type PluginCapability =
  | 'custom_report'
  | 'voucher_rule'
  | 'dashboard_kpi'
  | 'export_template';

export type PluginRunStatus = 'ok' | 'error' | 'truncated' | 'timed_out';

export const MAX_PLUGIN_BYTES = 64 * 1024;   // 64 KB
export const MAX_RESULT_ROWS = 5_000;
export const QUERY_TIMEOUT_MS = 3_000;

/** Custom report: single SELECT statement, no writes, no dangerous functions. */
export interface CustomReportPlugin {
  capability: 'custom_report';
  sql: string;
  columns: Array<{
    key: string;
    label: string;
    align?: 'left' | 'right';
    format?: 'number' | 'paise' | 'date' | 'text';
  }>;
  parameters?: Array<{
    key: string;
    label: string;
    type: 'string' | 'integer' | 'date';
    default?: string | number;
  }>;
  /** Optional: sort hint applied AFTER truncation, so sorting is bounded. */
  sort?: { column: string; direction: 'asc' | 'desc' } | null;
}

/** Voucher rule: conditional overrides evaluated at voucher save-time. */
export interface VoucherRulePlugin {
  capability: 'voucher_rule';
  voucherTypes: Array<'Sales' | 'Purchase' | 'Payment' | 'Receipt' | 'Journal' | 'Contra'>;
  conditions: VoucherRuleCondition;
  /** Actions are declarative nudges; they cannot post entries or mutate data. */
  actions: Array<{
    kind: 'warn' | 'block' | 'hint';
    message: string;
    field?: string;
  }>;
}

export interface VoucherRuleCondition {
  /** Whitelisted operators only. */
  op: '=='
    | '!='
    | '<'
    | '<='
    | '>'
    | '>='
    | 'in'
    | 'not_in'
    | 'starts_with'
    | 'ends_with'
    | 'contains'
    | 'and'
    | 'or';
  /** Field key (voucher field or ledger field). */
  field?: string;
  /** Scalar for binary operators; array for in/not_in. */
  value?: string | number | boolean | Array<string | number>;
  /** Nested conditions for and/or. */
  conditions?: VoucherRuleCondition[];
}

/** Dashboard KPI: single SELECT returning one numeric value + optional delta. */
export interface DashboardKpiPlugin {
  capability: 'dashboard_kpi';
  title: string;
  sql: string;
  format: 'paise' | 'number' | 'percent';
  /** Optional target label + threshold; purely informational. */
  target?: { label: string; thresholdPaise?: number } | null;
}

/** Export template: declarative CSV layout (no SQL execution). */
export interface ExportTemplatePlugin {
  capability: 'export_template';
  name: string;
  columns: Array<{
    key: string;
    label: string;
    format?: 'number' | 'paise' | 'date' | 'text';
  }>;
  /** Optional CSV filename pattern; no expressions. */
  filenamePattern?: string;
}

export type PluginPayload =
  | CustomReportPlugin
  | VoucherRulePlugin
  | DashboardKpiPlugin
  | ExportTemplatePlugin;

export interface PluginManifest {
  /** Strict JSON schema discriminator. */
  schemaVersion: '1.0';
  name: string;
  version: string;
  author?: string;
  description?: string;
  /** Composite capability (must match payload.capability). */
  capability: PluginCapability;
  payload: PluginPayload;
}

export interface ValidationIssue {
  code: string;
  severity: 'info' | 'warning' | 'danger';
  path: string;
  message: string;
}

export interface ValidationResult {
  ok: boolean;
  issues: ValidationIssue[];
  /** Parsed manifest, only populated when ok === true. */
  manifest: PluginManifest | null;
  /** SHA-256 of the raw payload as received (hex). */
  payloadHash: string;
  /** Byte length of the raw payload (for size limit check). */
  byteLength: number;
}

export interface PluginRow {
  id: string;
  name: string;
  version: string;
  author: string | null;
  description: string | null;
  capability: PluginCapability;
  payloadJson: string;
  payloadHash: string;
  installedAt: string;
  installedBy: string | null;
  isEnabled: boolean;
  lastRunAt: string | null;
  lastRunStatus: PluginRunStatus | null;
}

export interface PluginRunResult {
  status: PluginRunStatus;
  rows: Array<Record<string, unknown>>;
  truncated: boolean;
  timedOut: boolean;
  durationMs: number;
  rowCount: number;
  error?: string;
}

export interface PluginRunOptions {
  pluginId: string;
  dbPath: string;
  parameters?: Record<string, string | number>;
  performedBy: string;
}

export type PromptKind = 'scaffold' | 'fix_error' | 'extend';
