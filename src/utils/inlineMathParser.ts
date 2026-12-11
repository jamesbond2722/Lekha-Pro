/**
 * src/utils/inlineMathParser.ts
 * ---------------------------------------------------------------------------
 * Safe, zero-eval inline arithmetic evaluator for Qty and Rate fields.
 * Supports +, -, *, / and parentheses (e.g., "12*5", "1000/1.18", "500+125").
 * Returns null if the input is plain text, invalid, or non-finite.
 * ---------------------------------------------------------------------------
 */

export function evaluateInlineMath(raw: string): number | null {
  const cleaned = String(raw || '').replace(/,/g, '').trim();
  if (!cleaned || !/[+\-*/]/.test(cleaned)) return null;
  if (!/^[0-9.+\-*/()\s]+$/.test(cleaned)) return null;

  const tokens = cleaned.match(/\d+(?:\.\d+)?|[+\-*/()]/g);
  if (!tokens || tokens.length < 3) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpr = (): number => {
    let val = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const rhs = parseFactor();
      if (op === '/') {
        if (rhs === 0) return Number.NaN;
        val = val / rhs;
      } else {
        val = val * rhs;
      }
    }
    return val;
  };

  const parseFactor = (): number => {
    const tok = peek();
    if (tok === '(') {
      consume();
      const inner = parseExpr();
      if (consume() !== ')') return Number.NaN;
      return inner;
    }
    if (tok === '+' || tok === '-') {
      consume();
      const v = parseFactor();
      return tok === '-' ? -v : v;
    }
    const numStr = consume();
    return numStr !== undefined ? Number(numStr) : Number.NaN;
  };

  const result = parseExpr();
  if (pos !== tokens.length || !Number.isFinite(result) || result < 0) return null;
  return result;
}
