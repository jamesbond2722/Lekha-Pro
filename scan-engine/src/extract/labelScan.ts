// src/extract/labelScan.ts
// Finds label phrases in text lines and reads the value to their right or just below.
// Position-based and dictionary-based only; it never decides what a value MEANS (header.ts does).
import type { Word } from '../core/types.ts';
import type { Line } from '../layout/lines.ts';
import { LABELS, MAX_PHRASE, type LabelDef, type LabelKind } from './labels.ts';

export interface Tok { norm: string; raw: string; word: Word; line: number }
export interface LabelMatch {
  kind: LabelKind; phrase: string; weight: number; bare: boolean;
  line: number;                 // index in the lines array
  x: number; x2: number;        // label box (left, right)
  value: Tok[]; below: boolean; // value tokens, and whether they came from the line below
  labelWords: Word[];
}

const EDGE = new Set(['.', ':', ',', ';', '(', ')', '[', ']', '{', '}', '*', '|', '=']);
export function normTok(raw: string): string {
  let s = raw.toLowerCase();
  if (s === '#') return 'no';
  let a = 0, b = s.length;
  while (a < b && EDGE.has(s[a] as string)) a++;
  while (b > a && EDGE.has(s[b - 1] as string)) b--;
  s = s.slice(a, b);
  if (s === '#') return 'no';
  if (s.includes('.') && !s.includes('/') && s.split('.').every((x) => x.length <= 1)) s = s.split('.').join('');   // p.o -> po
  if (s === 'number' || s === 'nos' || s === 'num' || s === 'nbr') return 'no';
  if (s === '-' || s === '/' || s === '\\' || s === '–' || s === '—') return '';
  return s;
}

/** Words to tokens. 'Inv#:123' and 'No:INV5' are split into label and value; times such as 10:30 are not. */
export function tokensOfLine(line: Line, lineNo: number): Tok[] {
  const out: Tok[] = [];
  for (const w of line.words) {
    const t = w.text.trim();
    if (t === '') continue;
    const hash = t.indexOf('#');
    const colon = t.indexOf(':');
    let cut = -1;
    if (hash > 0 && hash < t.length - 1) cut = hash + 1;                                  // inv#123 -> inv# | 123
    else if (colon > 0 && colon < t.length - 1) {
      const left = t[colon - 1] as string;
      if (/[A-Za-z#.]/.test(left) && !t.startsWith('http')) cut = colon + 1;               // no:INV5 -> no: | INV5
    }
    if (cut > 0) {
      const l = t.slice(0, cut);
      let r = t.slice(cut);
      while (r.startsWith(':')) r = r.slice(1);
      if (l.endsWith('#') && l.length > 1) { out.push({ norm: normTok(l.slice(0, -1)), raw: l.slice(0, -1), word: w, line: lineNo }, { norm: 'no', raw: '#', word: w, line: lineNo }); }
      else out.push({ norm: normTok(l), raw: l, word: w, line: lineNo });
      if (r !== '') out.push({ norm: normTok(r), raw: r, word: w, line: lineNo });
    } else out.push({ norm: normTok(t), raw: t, word: w, line: lineNo });
  }
  return out;
}

function matchAt(toks: Tok[], at: number): { def: LabelDef; end: number } | null {
  let best: { def: LabelDef; end: number } | null = null;
  for (const def of LABELS) {
    let i = at, k = 0;
    const need = def.phrase.length;
    while (k < need && i < toks.length) {
      const n = (toks[i] as Tok).norm;
      if (n === '') { if (k === 0) break; i++; continue; }        // separators inside a phrase are skipped
      if (n !== def.phrase[k]) break;
      k++; i++;
    }
    if (k === need && (!best || need > best.def.phrase.length || (need === best.def.phrase.length && def.weight > best.def.weight))) best = { def, end: i };
  }
  return best;
}

export interface ScanOptions { gapFactor?: number }

/** All label hits with their values. Handles a label split over two lines ('Invoice' / 'No :'). */
export function scanLines(lines: Line[], opts: ScanOptions = {}): LabelMatch[] {
  const gapF = opts.gapFactor ?? 3.0;
  const toksByLine = lines.map((L, i) => tokensOfLine(L, i));
  const out: LabelMatch[] = [];
  const seen = new Set<string>();

  const run = (stream: Tok[], minStart: number, maxStart: number, mustCross: number): void => {
    let i = 0;
    while (i < stream.length) {
      const m = i >= minStart && i <= maxStart ? matchAt(stream, i) : null;
      if (!m || (mustCross >= 0 && !(i < mustCross && m.end > mustCross))) { i++; continue; }
      let end = m.end;
      // 'चालान सं / Inv #' : a second label of the same kind right after the first is one label
      for (;;) {
        let j = end;
        while (j < stream.length && (stream[j] as Tok).norm === '') j++;
        const nx = j < stream.length ? matchAt(stream, j) : null;
        if (nx && nx.def.kind === m.def.kind && nx.def.kind !== 'copy') end = nx.end; else break;
      }
      const first = stream[i] as Tok, last = stream[end - 1] as Tok;
      const key = first.line + ':' + first.word.x + ':' + m.def.kind + ':' + i;
      if (!seen.has(key)) {
        seen.add(key);
        const labelToks = stream.slice(i, end);
        // bare 'Date' right after a PO / order / challan label is that document's date
        let kind = m.def.kind;
        if (m.def.bare && kind === 'invoiceDate') {
          const prev = out.filter((o) => o.line === first.line && o.x < first.word.x).sort((a, b) => b.x - a.x)[0];
          if (prev && (prev.kind === 'otherNo' || prev.kind === 'otherDate')) kind = 'otherDate';
        }
        out.push({
          kind, phrase: m.def.phrase.join(' '), weight: m.def.weight, bare: !!m.def.bare, line: last.line,
          x: Math.min(...labelToks.map((t) => t.word.x)), x2: Math.max(...labelToks.map((t) => t.word.x + t.word.w)),
          value: [], below: false, labelWords: labelToks.map((t) => t.word),
        });
        const mt = out[out.length - 1] as LabelMatch;
        // value on the same line: up to the next label or a big gap
        let prevRight = last.word.x + last.word.w;
        const lineNo = last.line;
        const h = (lines[lineNo] as Line).h || 1;
        const val: Tok[] = [];
        for (let j = end; j < stream.length; j++) {
          const t = stream[j] as Tok;
          if (t.line !== lineNo) break;
          if (t.norm === '' && val.length === 0) { prevRight = t.word.x + t.word.w; mt.labelWords.push(t.word); continue; }
          if (matchAt(stream, j)) break;
          if (val.length > 0 && t.word.x - prevRight > gapF * h) break;
          if (t.word === last.word && t.raw === last.raw) continue;
          val.push(t); prevRight = t.word.x + t.word.w;
        }
        mt.value = val;
      }
      i = Math.max(end, i + 1);
    }
  };

  for (let li = 0; li < lines.length; li++) run(toksByLine[li] as Tok[], 0, Infinity, -1);
  // split labels: last 2 tokens of line i + the line i+1, only when line i+1 starts with 'no' / 'date'
  for (let li = 0; li + 1 < lines.length; li++) {
    const b = toksByLine[li + 1] as Tok[];
    const first = b[0];
    if (!first || !['no', 'date', 'dt'].includes(first.norm)) continue;
    const a = toksByLine[li] as Tok[];
    const tail = a.slice(-2);
    if (tail.length === 0) continue;
    const lastA = tail[tail.length - 1] as Tok;
    const L1 = lines[li] as Line, L2 = lines[li + 1] as Line;
    if (Math.abs(L2.x - lastA.word.x) > 6 * L1.h && Math.abs(L2.x - L1.x) > 6 * L1.h) continue;
    run([...tail, ...b], 0, tail.length - 1, tail.length);
  }
  // below-values
  for (const m of out) {
    if (m.value.length > 0) continue;
    const nl = lines[m.line + 1];
    if (!nl) continue;
    const L = lines[m.line] as Line;
    const toks = tokensOfLine(nl, m.line + 1);
    let startIdx = -1, bestD = Infinity;
    toks.forEach((t, idx) => {
      if (t.norm === '') return;
      const d = Math.abs(t.word.x - m.x);
      if (t.word.x >= m.x - 1.5 * L.h && t.word.x <= m.x2 + 4 * L.h && d < bestD) { bestD = d; startIdx = idx; }
    });
    if (startIdx < 0 || matchAt(toks, startIdx)) continue;
    const val: Tok[] = [toks[startIdx] as Tok];
    let right = (toks[startIdx] as Tok).word.x + (toks[startIdx] as Tok).word.w;
    for (let j = startIdx + 1; j < toks.length; j++) {
      const t = toks[j] as Tok;
      if (matchAt(toks, j) || t.word.x - right > gapF * L.h) break;
      val.push(t); right = t.word.x + t.word.w;
    }
    m.value = val; m.below = true;
  }
  return out.sort((a, b) => a.line - b.line || a.x - b.x);
}

export function valueText(m: LabelMatch): string { return m.value.map((t) => t.raw).join(' '); }
/** Words (label and value) a match uses, for kinds that must not leak into the supplier block. */
export function usedWords(m: LabelMatch): Word[] { return [...m.labelWords, ...m.value.map((t) => t.word)]; }
