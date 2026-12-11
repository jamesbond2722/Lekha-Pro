/**
 * Pure, safe recursive-descent arithmetic evaluator for the Ctrl+N Smart Calculator.
 * Supports +, -, *, /, parentheses, and Indian accounting percentage expressions:
 *  - "25000 * 18%"  -> 4500
 *  - "25000 + 18%"  -> 29500
 *  - "25000 - 10%"  -> 22500
 *  - "118000 / 1.18" -> 100000
 */

export type CalculatorEvalResult =
  | { ok: true; value: number; formatted: string }
  | { ok: false; error: string };

interface Token {
  type: 'num' | 'op' | 'lparen' | 'rparen' | 'pct';
  value: string;
}

function tokenize(expr: string): Token[] {
  const cleaned = expr.replace(/,/g, '').replace(/₹/g, '').trim();
  const tokens: Token[] = [];
  let i = 0;

  while (i < cleaned.length) {
    const ch = cleaned[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/\d|\./.test(ch)) {
      let numStr = '';
      let dots = 0;
      while (i < cleaned.length && /[\d.]/.test(cleaned[i])) {
        if (cleaned[i] === '.') dots++;
        if (dots > 1) throw new Error('Invalid decimal number');
        numStr += cleaned[i++];
      }
      tokens.push({ type: 'num', value: numStr });
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')' });
      i++;
      continue;
    }
    if (ch === '%') {
      tokens.push({ type: 'pct', value: '%' });
      i++;
      continue;
    }
    throw new Error(`Unsupported character "${ch}"`);
  }
  return tokens;
}

export function evaluateCalculatorExpression(rawExpr: string): CalculatorEvalResult {
  const trimmed = (rawExpr || '').trim();
  if (!trimmed) return { ok: false, error: 'Enter an expression (e.g. 25000+18%)' };

  try {
    const tokens = tokenize(trimmed);
    if (tokens.length === 0) return { ok: false, error: 'Enter an expression' };
    let pos = 0;

    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parseTermWithPct = (): { value: number; isPercent: boolean } => {
      let left = parseFactor();
      while (peek()?.type === 'op' && (peek().value === '*' || peek().value === '/')) {
        const op = consume().value;
        const right = parseFactor();
        const rhsVal = right.isPercent ? right.value / 100 : right.value;
        if (op === '/' && rhsVal === 0) throw new Error('Cannot divide by zero');
        left = {
          value: op === '*' ? (left.isPercent ? left.value / 100 : left.value) * rhsVal : (left.isPercent ? left.value / 100 : left.value) / rhsVal,
          isPercent: false
        };
      }
      return left;
    };

    const parseFactor = (): { value: number; isPercent: boolean } => {
      const tok = peek();
      if (!tok) throw new Error('Unexpected end of expression');
      if (tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        consume();
        const inner = parseFactor();
        return { value: tok.value === '-' ? -inner.value : inner.value, isPercent: inner.isPercent };
      }
      let baseVal: number;
      if (tok.type === 'lparen') {
        consume();
        baseVal = parseExpr();
        if (peek()?.type !== 'rparen') throw new Error('Missing closing )');
        consume();
      } else if (tok.type === 'num') {
        consume();
        baseVal = parseFloat(tok.value);
        if (!Number.isFinite(baseVal)) throw new Error('Invalid number');
      } else {
        throw new Error('Unexpected token');
      }
      if (peek()?.type === 'pct') {
        consume();
        return { value: baseVal, isPercent: true };
      }
      return { value: baseVal, isPercent: false };
    };

    const parseExpr = (): number => {
      const first = parseTermWithPct();
      let acc = first.isPercent ? first.value / 100 : first.value;
      while (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
        const op = consume().value;
        const rhs = parseTermWithPct();
        const delta = rhs.isPercent ? (acc * rhs.value) / 100 : rhs.value;
        acc = op === '+' ? acc + delta : acc - delta;
      }
      return acc;
    };

    const rawResult = parseExpr();
    if (pos < tokens.length) throw new Error('Unexpected trailing input');
    const rounded = Math.round(rawResult * 100) / 100;
    const formatted = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
    return { ok: true, value: rounded, formatted };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Invalid expression' };
  }
}
