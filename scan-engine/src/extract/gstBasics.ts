// src/extract/gstBasics.ts
// Small self-contained GSTIN / PAN / state helpers used by S5 only, so S5 does not depend on the exact
// signatures of S1 (src/gst/*). If you prefer the S1 versions, replace the bodies of these 6 functions.
// UNVERIFIED: the state table (long-standing codes; check against your S1 states.ts).

const CS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export const STATE_NAMES: Record<string, string> = {
  '01': 'Jammu and Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh', '05': 'Uttarakhand',
  '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh', '10': 'Bihar', '11': 'Sikkim',
  '12': 'Arunachal Pradesh', '13': 'Nagaland', '14': 'Manipur', '15': 'Mizoram', '16': 'Tripura', '17': 'Meghalaya',
  '18': 'Assam', '19': 'West Bengal', '20': 'Jharkhand', '21': 'Odisha', '22': 'Chhattisgarh', '23': 'Madhya Pradesh',
  '24': 'Gujarat', '26': 'Dadra and Nagar Haveli and Daman and Diu', '27': 'Maharashtra', '29': 'Karnataka', '30': 'Goa',
  '31': 'Lakshadweep', '32': 'Kerala', '33': 'Tamil Nadu', '34': 'Puducherry', '35': 'Andaman and Nicobar Islands',
  '36': 'Telangana', '37': 'Andhra Pradesh', '38': 'Ladakh', '97': 'Other Territory', '99': 'Centre Jurisdiction',
};

export function stateKey(s: string): string {
  return s.toLowerCase().split('&').join(' and ').split('').map((c) => (c >= 'a' && c <= 'z') ? c : ' ').join('').split(' ').filter(Boolean).join(' ');
}
const NAME_TO_CODE: [string, string][] = Object.entries(STATE_NAMES).map(([c, n]) => [stateKey(n), c] as [string, string])
  .concat([['orissa', '21'], ['pondicherry', '34'], ['uttaranchal', '05'], ['jammu kashmir', '01'], ['nct of delhi', '07'], ['andaman nicobar', '35']]);

/** Code for an exact state name ('Tamil Nadu', 'tamilnadu' is NOT matched). Null when unknown. */
export function stateCodeOfName(name: string): string | null {
  const k = stateKey(name);
  const hit = NAME_TO_CODE.find(([n]) => n === k);
  return hit ? hit[1] : null;
}
/** All state names (as whole words) found inside a text. Longest names first, so 'Andhra Pradesh' is not 'Pradesh'. */
export function statesInText(text: string): string[] {
  const t = ' ' + stateKey(text) + ' ';
  const found: string[] = [];
  const sorted = [...NAME_TO_CODE].sort((a, b) => b[0].length - a[0].length);
  let rest = t;
  for (const [n, c] of sorted) {
    const needle = ' ' + n + ' ';
    if (rest.includes(needle)) { if (!found.includes(c)) found.push(c); rest = rest.split(needle).join(' '); }
  }
  return found;
}

export function gstinCheckChar14(first14: string): string {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v = CS.indexOf(first14[i] as string);
    if (v < 0) return '?';
    const p = v * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(p / 36) + (p % 36);
  }
  return CS[(36 - (sum % 36)) % 36] as string;
}
const isD = (c: string): boolean => c >= '0' && c <= '9';
const isL = (c: string): boolean => c >= 'A' && c <= 'Z';

/** Shape only (no check character): 2 digits, 5 letters, 4 digits, 1 letter, 1 of 1-9A-Z, 'Z', 1 of 0-9A-Z. */
export function gstinShapeOk(s: string): boolean {
  if (s.length !== 15) return false;
  for (let i = 0; i < 15; i++) {
    const c = s[i] as string;
    const ok = (i < 2 || (i >= 7 && i < 11)) ? isD(c) : (i >= 2 && i < 7) || i === 11 ? isL(c) : i === 12 ? (isD(c) && c !== '0') || isL(c) : i === 13 ? c === 'Z' : (isD(c) || isL(c));
    if (!ok) return false;
  }
  return true;
}
export function gstinValid(s: string): boolean {
  return gstinShapeOk(s) && STATE_NAMES[s.slice(0, 2)] !== undefined && gstinCheckChar14(s.slice(0, 14)) === s[14];
}
export function cleanId(s: string): string {
  return s.toUpperCase().split('').filter((c) => isD(c) || isL(c)).join('');
}
const TO_DIGIT: Record<string, string> = { O: '0', Q: '0', D: '0', I: '1', L: '1', S: '5', B: '8', Z: '2', G: '6' };
const TO_LETTER: Record<string, string> = { '0': 'O', '1': 'I', '5': 'S', '8': 'B', '2': 'Z', '6': 'G' };

/** Repairs look-alike characters (O/0, I/1, S/5, B/8 ...) by position, then demands a valid check character. Null when it does not fit. */
export function repairGstin(raw: string): string | null {
  const s = cleanId(raw);
  if (s.length !== 15) return null;
  let out = '';
  for (let i = 0; i < 15; i++) {
    const c = s[i] as string;
    const wantD = i < 2 || (i >= 7 && i < 11);
    const wantL = (i >= 2 && i < 7) || i === 11 || i === 13;
    if (wantD && !isD(c)) out += TO_DIGIT[c] ?? c;
    else if (wantL && !isL(c)) out += TO_LETTER[c] ?? c;
    else out += c;
  }
  return gstinValid(out) ? out : null;
}
export function panShapeOk(s: string): boolean {
  if (s.length !== 10) return false;
  for (let i = 0; i < 10; i++) { const c = s[i] as string; if (i < 5 || i === 9 ? !isL(c) : !isD(c)) return false; }
  return true;
}
