export interface SqlGuardResult {
  ok: boolean;
  issues: Array<{ code: string; message: string }>;
  sanitizedSql: string;
}

export const ALLOWED_PLUGIN_TABLES = new Set([
  'vouchers',
  'voucher_entries',
  'voucher_types',
  'voucher_charges',
  'voucher_bill_refs',
  'voucher_cost_centres',
  'voucher_gst_lines',
  'ledgers',
  'account_groups',
  'stock_items',
  'stock_groups',
  'stock_categories',
  'stock_movements',
  'units',
  'godowns',
  'cost_centres',
  'cost_categories',
  'financial_years',
  'gst_rates',
  'hsn_sac_master',
  'gstr2b_reconciliations',
  'tds_deductions',
  'tds_tcs_sections',
  'bank_reconciliation_items',
  'budgets',
]);

const MUTATION_KEYWORDS = [
  'INSERT', 'UPDATE', 'DELETE', 'DROP', 'ALTER', 'ATTACH', 'DETACH',
  'PRAGMA', 'VACUUM', 'CREATE', 'RECURSIVE', 'REINDEX', 'ANALYZE',
] as const;

const DANGEROUS_FUNCTIONS = [
  'load_extension',
  'randomblob',
  'zeroblob',
  'readfile',
  'writefile',
  'edit',
  'fts3_tokenizer',
  'sqlite_compileoption_get',
  'sqlite_compileoption_used',
  'sqlite_source_id',
  'sqlite_version',
] as const;

const SENSITIVE_TABLES = [
  'company_users',
  'company_security',
  'app_settings',
  'settings',
  'audit_log',
  'edit_log',
  'lock_dates',
  'user_plugins',
  'plugin_runs',
  'plugin_prompts_history',
  'sqlite_master',
  'sqlite_schema',
  'sqlite_temp_master',
] as const;

export function stripCommentsAndLiterals(sql: string): string {
  const out: string[] = [];
  let i = 0;
  const len = sql.length;
  while (i < len) {
    const ch = sql[i];
    if (ch === '-' && sql[i + 1] === '-') {
      const nl = sql.indexOf('\n', i + 2);
      if (nl === -1) break;
      out.push(' ');
      i = nl + 1;
      continue;
    }
    if (ch === '/' && sql[i + 1] === '*') {
      const close = sql.indexOf('*/', i + 2);
      if (close === -1) {
        out.push(' ');
        break;
      }
      out.push(' ');
      i = close + 2;
      continue;
    }
    if (ch === "'") {
      let j = i + 1;
      while (j < len) {
        if (sql[j] === "'") {
          if (sql[j + 1] === "'") {
            j += 2;
            continue;
          }
          break;
        }
        j++;
      }
      out.push(" ' ' ");
      i = j + 1;
      continue;
    }
    out.push(ch);
    i++;
  }
  return out.join('');
}

function wholeWordMatch(haystack: string, needle: string): boolean {
  const lower = haystack.toLowerCase();
  const target = needle.toLowerCase();
  const isWord = (c: string) => /[a-z0-9_]/.test(c);
  let idx = 0;
  while ((idx = lower.indexOf(target, idx)) !== -1) {
    const before = idx === 0 ? ' ' : lower[idx - 1];
    const afterIdx = idx + target.length;
    const after = afterIdx >= lower.length ? ' ' : lower[afterIdx];
    if (!isWord(before) && !isWord(after)) return true;
    idx += target.length;
  }
  return false;
}

function findSensitiveTable(sql: string): string | null {
  const stripped = sql.replace(/["'`]/g, ' ');
  for (const t of SENSITIVE_TABLES) {
    if (wholeWordMatch(stripped, t)) return t;
  }
  const m = /\bsqlite_[a-z0-9_]+\b/i.exec(stripped);
  if (m) return m[0];
  return null;
}

function findPragmaFunction(sql: string): string | null {
  const m = /\bpragma_[a-z0-9_]+\s*\(/i.exec(sql);
  return m ? m[0].replace(/\s*\($/, '') : null;
}

function findReplaceStatement(sql: string): string | null {
  if (/\breplace\s+into\b/i.test(sql)) return 'REPLACE INTO';
  if (/\binsert\s+or\s+replace\b/i.test(sql)) return 'INSERT OR REPLACE';
  return null;
}

function extractCteNames(sanitized: string): Set<string> {
  const cteNames = new Set<string>();
  const trimmed = sanitized.trim();
  if (!/^WITH\b/i.test(trimmed)) return cteNames;
  const cteRe = /(?:^WITH\s+|,\s*)([a-zA-Z_][a-zA-Z0-9_]*)\s*(?:\([^)]*\))?\s*AS\s*\(/gi;
  let m: RegExpExecArray | null;
  while ((m = cteRe.exec(trimmed)) !== null) {
    cteNames.add(m[1].toLowerCase());
  }
  return cteNames;
}

function findDisallowedTables(sanitized: string): string[] {
  const stripped = sanitized.replace(/["'`]/g, ' ');
  const cteNames = extractCteNames(stripped);
  const disallowed: string[] = [];
  const refRe = /\b(?:FROM|JOIN)\s+([a-zA-Z_][a-zA-Z0-9_.]*)/gi;
  let m: RegExpExecArray | null;
  while ((m = refRe.exec(stripped)) !== null) {
    const rawIdent = m[1].toLowerCase();
    const tableName = rawIdent.includes('.') ? rawIdent.split('.').pop()! : rawIdent;
    if (cteNames.has(tableName)) continue;
    if (!ALLOWED_PLUGIN_TABLES.has(tableName)) {
      disallowed.push(rawIdent);
    }
  }
  return disallowed;
}

export function guardSql(rawSql: string): SqlGuardResult {
  const issues: SqlGuardResult['issues'] = [];
  const sql = (rawSql ?? '').trim();
  if (sql.length === 0) {
    return { ok: false, issues: [{ code: 'SQL_EMPTY', message: 'SQL is empty.' }], sanitizedSql: '' };
  }
  if (/\/\*|\*\/|--/.test(sql)) {
    issues.push({ code: 'SQL_COMMENTS_FORBIDDEN', message: 'SQL comments are not allowed in plugins.' });
  }
  const sanitized = stripCommentsAndLiterals(sql);
  const upperStart = sanitized.trim().toUpperCase();

  if (!/^(SELECT|WITH)\b/i.test(upperStart)) {
    issues.push({ code: 'SQL_NOT_SELECT', message: 'Plugin SQL must start with SELECT or WITH.' });
  }
  if (/^WITH\b/i.test(upperStart) && !wholeWordMatch(sanitized, 'SELECT')) {
    issues.push({ code: 'SQL_NOT_SELECT', message: 'WITH clause must resolve to a SELECT statement.' });
  }
  if (sanitized.includes(';')) {
    issues.push({ code: 'SQL_MULTI_STATEMENT', message: 'Semicolons not allowed.' });
  }
  for (const kw of MUTATION_KEYWORDS) {
    if (wholeWordMatch(sanitized, kw)) {
      issues.push({ code: 'SQL_MUTATION_KEYWORD', message: `Forbidden keyword detected: ${kw}.` });
    }
  }
  for (const fn of DANGEROUS_FUNCTIONS) {
    if (wholeWordMatch(sanitized, fn)) {
      issues.push({ code: 'SQL_DANGEROUS_FUNCTION', message: `Forbidden function detected: ${fn}.` });
    }
  }
  const pragmaFn = findPragmaFunction(sanitized);
  if (pragmaFn) {
    issues.push({ code: 'SQL_PRAGMA_FUNCTION', message: `Forbidden pragma function: ${pragmaFn}.` });
  }
  const sensitive = findSensitiveTable(sanitized);
  if (sensitive) {
    issues.push({ code: 'SQL_SENSITIVE_TABLE', message: `Sensitive table detected: ${sensitive}.` });
  }
  const replaceStmt = findReplaceStatement(sanitized);
  if (replaceStmt) {
    issues.push({ code: 'SQL_REPLACE_STATEMENT', message: `Forbidden statement form: ${replaceStmt}.` });
  }
  for (const badTable of findDisallowedTables(sanitized)) {
    issues.push({
      code: 'SQL_TABLE_NOT_ALLOWED',
      message: `Table "${badTable}" is not in the plugin read allow-list.`,
    });
  }
  return { ok: issues.length === 0, issues, sanitizedSql: sanitized };
}
