/**
 * pluginSqlGuard.ts
 * ---------------------------------------------------------------------------
 * SQL sandbox guard for `custom_report` and `dashboard_kpi` plugins.
 *
 * A plugin's SQL must be a SINGLE read-only statement. This module is the
 * first line of defence â€” the second is `pluginRunner` opening the DB with
 * `readonly: true` + `PRAGMA query_only = ON` + `stmt.readonly === true`
 * assertion.
 *
 * Defence layers here:
 *  1. Reject if, after stripping `--` and `/* *\/` comments and `'...'`
 *     string literals, the SQL does NOT start with `SELECT` or `WITH`.
 *  2. Reject if it contains `;` (multi-statement) after stripping.
 *  3. Reject whole-word mutations: INSERT, UPDATE, DELETE, DROP, ALTER,
 *     ATTACH, DETACH, PRAGMA, VACUUM, REPLACE, CREATE, RECURSIVE.
 *  4. Reject dangerous functions: load_extension, randomblob, zeroblob.
 *  5. Reject sensitive tables: company_users, company_security,
 *     app_settings, sqlite_master, sqlite_schema, sqlite_temp_master.
 *  6. MUST NOT falsely reject legitimate columns such as `created_at`,
 *     `updated_at`, `deleted_at`, `user_id`, `created_by`, `updated_by`.
 *
 * All comparisons are case-insensitive; identifiers are matched as
 * whole-word boundaries so `\breplace\b` triggers but `\breplacement\b`
 * does not.
 * ---------------------------------------------------------------------------
 */

export interface SqlGuardResult {
  ok: boolean;
  issues: Array<{
    code: string;
    message: string;
  }>;
  /** Sanitized SQL with comments + literals replaced by placeholders. */
  sanitizedSql: string;
}

const MUTATION_KEYWORDS = [
  'INSERT', 'UPDATE', 'DELETE', 'DROP', 'ALTER', 'ATTACH', 'DETACH',
  'PRAGMA', 'VACUUM', 'REPLACE', 'CREATE', 'RECURSIVE',
] as const;

const DANGEROUS_FUNCTIONS = ['load_extension', 'randomblob', 'zeroblob'] as const;

const SENSITIVE_TABLES = [
  'company_users', 'company_security', 'app_settings',
  'sqlite_master', 'sqlite_schema', 'sqlite_temp_master',
] as const;

/**
 * Replace SQL comments and single-quoted string literals with safe
 * placeholders so keyword scanning cannot be tripped up by literals like
 * 'Please INSERT your name' inside a WHERE clause.
 *
 * Handles:
 *  - `--` line comments (to EOL)
 *  - `/* ... *\/` block comments (multi-line)
 *  - `'...'` string literals with `''` (SQL-standard escape)
 */
export function stripCommentsAndLiterals(sql: string): string {
  const out: string[] = [];
  let i = 0;
  const len = sql.length;
  while (i < len) {
    const ch = sql[i];
    // Line comment
    if (ch === '-' && sql[i + 1] === '-') {
      const nl = sql.indexOf('\n', i + 2);
      if (nl === -1) break;
      out.push(' ');
      i = nl + 1;
      continue;
    }
    // Block comment
    if (ch === '/' && sql[i + 1] === '*') {
      const close = sql.indexOf('*/', i + 2);
      if (close === -1) {
        // Unterminated block comment â€” consume to end.
        out.push(' ');
        break;
      }
      out.push(' ');
      i = close + 2;
      continue;
    }
    // Single-quoted string literal (SQL-standard escape: doubled '').
    if (ch === "'") {
      let j = i + 1;
      while (j < len) {
        if (sql[j] === "'") {
          if (sql[j + 1] === "'") {
            j += 2; // escaped quote
            continue;
          }
          break; // end of literal
        }
        j++;
      }
      out.push(' \u2018? \u2019'); // safe placeholder
      i = j + 1;
      continue;
    }
    out.push(ch);
    i++;
  }
  return out.join('');
}

/** Whole-word case-insensitive match. `\b` in JS regex covers `_` as word char, so we use a custom boundary. */
function wholeWordMatch(haystack: string, needle: string): boolean {
  const lower = haystack.toLowerCase();
  const target = needle.toLowerCase();
  let idx = 0;
  while ((idx = lower.indexOf(target, idx)) !== -1) {
    const before = idx === 0 ? ' ' : lower[idx - 1];
    const afterIdx = idx + target.length;
    const after = afterIdx >= lower.length ? ' ' : lower[afterIdx];
    const isWord = (c: string) => /[a-z0-9_]/.test(c);
    if (!isWord(before) && !isWord(after)) return true;
    idx += target.length;
  }
  return false;
}

/**
 * Sensitive-table names must be caught even when prefixed by a schema like
 * `main.sqlite_master` or `"company_users"`. We match the bare name as a
 * whole word after stripping quotes.
 */
function containsSensitiveTable(sql: string): string | null {
  const stripped = sql.replace(/["'`]/g, ' ');
  for (const t of SENSITIVE_TABLES) {
    if (wholeWordMatch(stripped, t)) return t;
  }
  return null;
}

export function guardSql(rawSql: string): SqlGuardResult {
  const issues: SqlGuardResult['issues'] = [];
  const sql = (rawSql ?? '').trim();

  if (sql.length === 0) {
    return {
      ok: false,
      issues: [{ code: 'SQL_EMPTY', message: 'SQL is empty.' }],
      sanitizedSql: '',
    };
  }

  const sanitized = stripCommentsAndLiterals(sql);
  const trimmedSanitized = sanitized.trim().toUpperCase();

  // 1) Must start with SELECT or WITH.
  if (!/^(SELECT|WITH)\b/i.test(trimmedSanitized)) {
    issues.push({
      code: 'SQL_NOT_SELECT',
      message: 'Plugin SQL must start with SELECT or WITH.',
    });
  }

  // 2) Multi-statement guard: any `;` in the sanitized SQL is a red flag.
  if (sanitized.includes(';')) {
    issues.push({
      code: 'SQL_MULTI_STATEMENT',
      message: 'Semicolons are not allowed in plugin SQL.',
    });
  }

  // 3) Whole-word mutation rejection.
  for (const kw of MUTATION_KEYWORDS) {
    if (wholeWordMatch(sanitized, kw)) {
      issues.push({
        code: 'SQL_MUTATION_KEYWORD',
        message: `Forbidden keyword detected: ${kw}.`,
      });
    }
  }

  // 4) Dangerous functions.
  for (const fn of DANGEROUS_FUNCTIONS) {
    if (wholeWordMatch(sanitized, fn)) {
      issues.push({
        code: 'SQL_DANGEROUS_FUNCTION',
        message: `Forbidden function detected: ${fn}.`,
      });
    }
  }

  // 5) Sensitive tables.
  const sensitive = containsSensitiveTable(sanitized);
  if (sensitive) {
    issues.push({
      code: 'SQL_SENSITIVE_TABLE',
      message: `Sensitive table detected: ${sensitive}.`,
    });
  }

  return {
    ok: issues.length === 0,
    issues,
    sanitizedSql: sanitized,
  };
}
