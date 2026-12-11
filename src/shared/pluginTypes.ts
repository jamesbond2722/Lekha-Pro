export type PluginCapability =
  | 'custom_report'
  | 'voucher_rule'
  | 'dashboard_kpi'
  | 'export_template'
  | 'reminder_rule'
  | 'import_mapper'
  | 'gst_check';

export type PluginRunStatus = 'ok' | 'error' | 'truncated' | 'timed_out';
export type PluginKind = 'report' | 'check' | 'proposer';

export interface PluginProposalLineRef {
  ledger: { column?: string; name?: string };
  side: 'Dr' | 'Cr';
  amount: { column: string };
}

export type PluginProposalSpec =
  | {
      type: 'voucherDraft';
      voucherType: 'Journal' | 'Contra' | 'Payment' | 'Receipt' | 'Credit Note' | 'Debit Note';
      narration: string;
      dateColumn?: string;
      rowKeyColumn: string;
      lines: PluginProposalLineRef[];
    }
  | {
      type: 'stockOpeningSet';
      rowKeyColumn: string;
      itemColumn: string;
      itemNameColumn?: string;
      openingQtyMilliColumn: string;
      openingValuePaiseColumn: string;
      reasonTemplate?: string;
    };

export const MAX_PLUGIN_BYTES = 64 * 1024;
export const MAX_RESULT_ROWS = 5_000;
export const QUERY_TIMEOUT_MS = 3_000;

export interface CustomReportPlugin {
  capability: 'custom_report';
  sql: string;
  columns: Array<{
    key: string;
    label: string;
    align?: 'left' | 'right';
    format?: 'number' | 'paise' | 'qty_milli' | 'date' | 'text';
    expr?: string;
  }>;
  parameters?: Array<{
    key: string;
    label: string;
    type: 'string' | 'integer' | 'date';
    default?: string | number;
  }>;
  kind?: PluginKind;
  proposal?: PluginProposalSpec | null;
  sort?: { column: string; direction: 'asc' | 'desc' } | null;
}

export interface VoucherRulePlugin {
  capability: 'voucher_rule';
  voucherTypes: Array<'Sales' | 'Purchase' | 'Payment' | 'Receipt' | 'Journal' | 'Contra'>;
  conditions: VoucherRuleCondition;
  actions: Array<{
    kind: 'warn' | 'block' | 'hint';
    message: string;
    field?: string;
  }>;
}

export interface VoucherRuleCondition {
  op:
    | '=='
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
  field?: string;
  value?: string | number | boolean | Array<string | number>;
  conditions?: VoucherRuleCondition[];
}

export interface DashboardKpiPlugin {
  capability: 'dashboard_kpi';
  title: string;
  sql: string;
  format: 'paise' | 'number' | 'percent';
  target?: { label: string; thresholdPaise?: number } | null;
}

export interface ExportTemplatePlugin {
  capability: 'export_template';
  name: string;
  columns: Array<{
    key: string;
    label: string;
    format?: 'number' | 'paise' | 'qty_milli' | 'date' | 'text';
  }>;
  filenamePattern?: string;
}

export interface ReminderRulePlugin {
  capability: 'reminder_rule';
  title: string;
  sql: string;
  schedule?: 'on_open' | 'daily';
  severity?: 'info' | 'warning';
}

export interface ImportMapperPlugin {
  capability: 'import_mapper';
  targetVoucherType: 'Receipt' | 'Payment' | 'Purchase' | 'Sales';
  columnMap: Record<string, string>;
}

export interface GstCheckPlugin {
  capability: 'gst_check';
  title: string;
  sql: string;
}

export type PluginPayload =
  | CustomReportPlugin
  | VoucherRulePlugin
  | DashboardKpiPlugin
  | ExportTemplatePlugin
  | ReminderRulePlugin
  | ImportMapperPlugin
  | GstCheckPlugin;

export interface PluginManifest {
  schemaVersion: '1.0' | '1.1';
  name: string;
  version: string;
  author?: string;
  description?: string;
  whatItDoes?: string;
  dataItReads?: string;
  capability: PluginCapability;
  payload: PluginPayload;
}

export interface ValidationIssue {
  code: string;
  path: string;
  message: string;
  severity: 'info' | 'warning' | 'danger';
}

export interface ValidationResult {
  ok: boolean;
  issues: ValidationIssue[];
  manifest: PluginManifest | null;
  payloadHash: string;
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
  lastRunStatus: PluginRunStatus | 'never' | null;
}

export interface PluginRunOptions {
  pluginId: string;
  dbPath: string;
  parameters?: Record<string, string | number>;
  performedBy: string;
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

export type PromptKind = 'scaffold' | 'fix_error' | 'extend';
