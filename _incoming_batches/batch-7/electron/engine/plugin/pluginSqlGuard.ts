/**
 * pluginSqlGuard.ts
 * ---------------------------------------------------------------------------
 * Batch 7 revision. Fixes from cross-batch review:
 *
 *   1. Block `pragma_*` functions (pragma_table_info, pragma_index_info, ...)
 *      â€” they leak schema.
 *   2. Block any `sqlite_*` table (sqlite_stat1, sqlite_sequence, ...).
 *   3. Allow bare `replace(a,b,c)` â€” the string function. Block only
 *      `REPLACE INTO` and `INSERT OR REPLACE` (statement forms). The old
 *      whole-word matcher wrongly matched `replace` inside `replacement_text`
 *      AND wrongly matched the string function.
 *   4. Preserve the `created_at` / `updated_at` / `replacement_text` false-
 *      positive guards.
 *
 * Layers (unchanged):
 *   - comments + string literals stripped before tokenizing
 *   - must start with SELECT or WITH
 *   - no `;` in sanitized SQL
 *   - forbidden mutation keywords (INSERT, UPDATE, DELETE, DROP, ALTER,
 *     ATTACH, DETACH, PRAGMA, VACUUM, CREATE, RECURSIVE) as whole words
 *   - forbidden functions: load_extension, randomblob, zeroblob
 *   - forbidden table patterns: pragma_*, sqlite_*, plus the explicit list
 *     (company_users, company_security, app_settings, sqlite_master,
 *     sqlite_schema, sqlite_temp_master)
 *
 * NOTE: `replace` is now treated specially. It is NOT in the mutation list.
 * Instead, `REPLACE INTO` and `INSERT OR REPLACE` are caught as multi-word
 * patterns AFTER sanitization.
 * ---------------------------------------------------------------------------
 */

export interface SqlGuardResult {
  ok: boolean;
  issues: Array<{ code: string; message: string }>;
  sanitizedSql: string;
}

const MUTATION_KEYWORDS = [
  'INSERT', 'UPDATE', 'DELETE', 'DROP', 'ALTER', 'ATTACH', 'DETACH',
  'PRAGMA', 'VACUUM', 'CREATE', 'RECURSIVE',
] as const;

const DANGEROUS_FUNCTIONS = ['load_extension', 'randomblob', 'zeroblob'] as const;

const SENSITIVE_TABLES = [
  'company_users', 'company_security', 'app_settings',
  'sqlite_master', 'sqlite_schema', 'sqlite_temp_master',
] as const;

/**
 * Strip SQL comments and single-quoted string literals. Same algorithm as
 * Batch 5 (verified by tests). Returns the sanitized text with literals
 * replaced by a safe placeholder.
 */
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
      if (close === -1) { out.push(' '); break; }
      out.push(' ');
      i = close + 2;
      continue;
    }
    if (ch === "'") {
      let j = i + 1;
      while (j < len) {
        if (sql[j] === "'") {
          if (sql[j + 1] === "'") { j += 2; continue; }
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

/** Whole-word match with `_` treated as a word character (column names). */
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

/**
 * Detect sensitive-table names. Two categories:
 *   1. Explicit list (whole-word).
 *   2. Any identifier starting with `sqlite_` (system tables).
 * Both are checked after stripping quotes/backticks.
 */
function findSensitiveTable(sql: string): string | null {
  const stripped = sql.replace(/["'`]/g, ' ');
  for (const t of SENSITIVE_TABLES) {
    if (wholeWordMatch(stripped, t)) return t;
  }
  // Any bare `sqlite_<name>` identifier (stat1, sequence, autoindex, ...).
  const m = /\bsqlite_[a-z0-9_]+\b/i.exec(stripped);
  if (m) return m[0];
  return null;
}

/** Detect `pragma_*` function calls (schema introspection). */
function findPragmaFunction(sql: string): string | null {
  const m = /\bpragma_[a-z0-9_]+\s*\(/i.exec(sql);
  return m ? m[0].replace(/\s*\($/, '') : null;
}

/** Detect `REPLACE INTO` and `INSERT OR REPLACE` (statement forms). */
function findReplaceStatement(sql: string): string | null {
  if (/\breplace\s+into\b/i.test(sql)) return 'REPLACE INTO';
  if (/\binsert\s+or\s+replace\b/i.test(sql)) return 'INSERT OR REPLACE';
  return null;
}

export function guardSql(rawSql: string): SqlGuardResult {
  const issues: SqlGuardResult['issues'] = [];
  const sql = (rawSql ?? '').trim();
  if (sql.length === 0) {
    return { ok: false, issues: [{ code: 'SQL_EMPTY', message: 'SQL is empty.' }], sanitizedSql: '' };
  }
  const sanitized = stripCommentsAndLiterals(sql);
  const upperStart = sanitized.trim().toUpperCase();

  if (!/^(SELECT|WITH)\b/i.test(upperStart)) {
    issues.push({ code: 'SQL_NOT_SELECT', message: 'Plugin SQL must start with SELECT or WITH.' });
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
  return { ok: issues.length === 0, issues, sanitizedSql: sanitized };
}