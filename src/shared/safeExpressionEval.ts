export type ExprRow = Record<string, unknown>;

const MAX_EXPR_LENGTH = 240;
const MAX_AST_DEPTH = 12;

type Token =
  | { type: 'num'; value: number }
  | { type: 'ident'; name: string }
  | { type: 'op'; op: string }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma' };

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let numStr = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        numStr += expr[i++];
      }
      const n = Number(numStr);
      if (!Number.isFinite(n)) throw new Error(`Invalid number "${numStr}".`);
      tokens.push({ type: 'num', value: n });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) {
        ident += expr[i++];
      }
      tokens.push({ type: 'ident', name: ident });
      continue;
    }
    const twoChar = expr.slice(i, i + 2);
    if (twoChar === '==' || twoChar === '!=' || twoChar === '<=' || twoChar === '>=') {
      tokens.push({ type: 'op', op: twoChar });
      i += 2;
      continue;
    }
    if ('+-*/%<>'.includes(ch)) {
      tokens.push({ type: 'op', op: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma' });
      i++;
      continue;
    }
    throw new Error(`Disallowed character "${ch}" in expression.`);
  }
  return tokens;
}

const ALLOWED_FUNCS = new Set(['if', 'round', 'abs', 'min', 'max', 'rupees']);

export function evaluateSafeExpression(rawExpr: string, row: ExprRow): number {
  const expr = (rawExpr || '').trim();
  if (!expr) throw new Error('Expression is empty.');
  if (expr.length > MAX_EXPR_LENGTH) {
    throw new Error(`Expression exceeds ${MAX_EXPR_LENGTH} characters.`);
  }

  const tokens = tokenize(expr);
  let pos = 0;

  function parseComparison(depth: number): number {
    if (depth > MAX_AST_DEPTH) throw new Error('Expression nesting limit exceeded.');
    let left = parseAddSub(depth + 1);
    while (pos < tokens.length && tokens[pos].type === 'op' && ['==', '!=', '<', '<=', '>', '>='].includes((tokens[pos] as any).op)) {
      const op = (tokens[pos++] as { type: 'op'; op: string }).op;
      const right = parseAddSub(depth + 1);
      if (op === '==') left = left === right ? 1 : 0;
      else if (op === '!=') left = left !== right ? 1 : 0;
      else if (op === '<') left = left < right ? 1 : 0;
      else if (op === '<=') left = left <= right ? 1 : 0;
      else if (op === '>') left = left > right ? 1 : 0;
      else if (op === '>=') left = left >= right ? 1 : 0;
    }
    return left;
  }

  function parseAddSub(depth: number): number {
    if (depth > MAX_AST_DEPTH) throw new Error('Expression nesting limit exceeded.');
    let left = parseMulDiv(depth + 1);
    while (pos < tokens.length && tokens[pos].type === 'op' && ['+', '-'].includes((tokens[pos] as any).op)) {
      const op = (tokens[pos++] as { type: 'op'; op: string }).op;
      const right = parseMulDiv(depth + 1);
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseMulDiv(depth: number): number {
    if (depth > MAX_AST_DEPTH) throw new Error('Expression nesting limit exceeded.');
    let left = parsePrimary(depth + 1);
    while (pos < tokens.length && tokens[pos].type === 'op' && ['*', '/', '%'].includes((tokens[pos] as any).op)) {
      const op = (tokens[pos++] as { type: 'op'; op: string }).op;
      const right = parsePrimary(depth + 1);
      if ((op === '/' || op === '%') && right === 0) return 0;
      if (op === '*') left = left * right;
      else if (op === '/') left = left / right;
      else left = left % right;
    }
    return left;
  }

  function parsePrimary(depth: number): number {
    if (depth > MAX_AST_DEPTH) throw new Error('Expression nesting limit exceeded.');
    const tok = tokens[pos];
    if (!tok) throw new Error('Unexpected end of expression.');

    if (tok.type === 'op' && tok.op === '-') {
      pos++;
      return -parsePrimary(depth + 1);
    }
    if (tok.type === 'num') {
      pos++;
      return tok.value;
    }
    if (tok.type === 'lparen') {
      pos++;
      const inner = parseComparison(depth + 1);
      if (tokens[pos]?.type !== 'rparen') throw new Error('Missing closing parenthesis.');
      pos++;
      return inner;
    }
    if (tok.type === 'ident') {
      pos++;
      if (tokens[pos]?.type === 'lparen') {
        const fnName = tok.name.toLowerCase();
        if (!ALLOWED_FUNCS.has(fnName)) {
          throw new Error(`Function "${tok.name}" is not allowed.`);
        }
        pos++; // consume left paren
        const args: number[] = [];
        if (tokens[pos]?.type !== 'rparen') {
          args.push(parseComparison(depth + 1));
          while (tokens[pos]?.type === 'comma') {
            pos++;
            args.push(parseComparison(depth + 1));
          }
        }
        if (tokens[pos]?.type !== 'rparen') throw new Error(`Missing ')' after ${tok.name}.`);
        pos++;
        if (fnName === 'if') return args[0] ? (args[1] ?? 0) : (args[2] ?? 0);
        if (fnName === 'round') return Math.round(args[0] ?? 0);
        if (fnName === 'abs') return Math.abs(args[0] ?? 0);
        if (fnName === 'min') return args.length ? Math.min(...args) : 0;
        if (fnName === 'max') return args.length ? Math.max(...args) : 0;
        if (fnName === 'rupees') return Math.round((args[0] ?? 0) * 100);
      }
      if (tok.name === '__proto__' || tok.name === 'constructor' || tok.name === 'prototype') {
        throw new Error(`Disallowed identifier "${tok.name}".`);
      }
      const rawVal = Object.prototype.hasOwnProperty.call(row, tok.name) ? row[tok.name] : 0;
      const numVal = Number(rawVal);
      return Number.isFinite(numVal) ? numVal : 0;
    }
    throw new Error('Unexpected token in expression.');
  }

  const result = parseComparison(0);
  if (pos < tokens.length) throw new Error('Unexpected trailing tokens in expression.');
  return result;
}
