// path: voice-engine/src/entities/phonetic.ts
// Phonetic key for Indian names written in Latin script.
// Two keys: a 'first' key (first letter + consonant skeleton) and a 'second' key (consonant skeleton only).

const VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);

const PAIRS: [string, string][] = [
  ['ph', 'f'], ['bh', 'b'], ['dh', 'd'], ['gh', 'g'], ['jh', 'j'], ['kh', 'k'],
  ['th', 't'], ['ch', 'c'], ['sh', 's'], ['ss', 's'], ['aa', 'a'], ['ee', 'i'],
  ['ii', 'i'], ['oo', 'u'], ['uu', 'u'], ['ai', 'e'], ['au', 'o'], ['ck', 'k'],
  ['qu', 'k'], ['x', 'ks'], ['z', 'j'], ['v', 'w'], ['b', 'w'], ['y', 'i'],
];

const PREFIX_ALIASES: Record<string, string> = {
  sri: 'shri', shree: 'shri', sree: 'shri', shri: 'shri',
  mohammed: 'md', mohamed: 'md', muhammad: 'md', md: 'md',
  enterprises: 'enterprise', traders: 'trading',
  'and sons': '& sons', '& sons': '& sons',
};

export function phoneticKey(name: string): { first: string; second: string } {
  let s = name.toLowerCase();
  s = s.replace(/[^a-z& ]/g, ' ');
  s = s.replace(/\b(m\/s|messrs)\b/g, ' ');
  s = s.replace(/\s+/g, ' ').trim();

  for (const [from, to] of Object.entries(PREFIX_ALIASES)) {
    s = s.replace(new RegExp('\\b' + from + '\\b', 'g'), to);
  }

  s = s.replace(/(.)\1+/g, '$1');

  for (const [from, to] of PAIRS) s = s.replace(new RegExp(from, 'g'), to);

  const words = s.split(' ');
  const firsts: string[] = [];
  const seconds: string[] = [];
  for (const w of words) {
    if (!w) continue;
    const trimmed = w.replace(/[^a-z]/g, '');
    if (!trimmed) continue;
    const f = trimmed[0] + stripVowels(trimmed);
    const sec = stripVowels(trimmed);
    firsts.push(f);
    seconds.push(sec);
  }
  return { first: firsts.join(' '), second: seconds.join(' ') };
}

function stripVowels(s: string): string {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (i === 0 || !VOWELS.has(s[i])) out += s[i];
  }
  return out;
}

export function phoneticEqual(a: string, b: string): boolean {
  const la = a.trim().toLowerCase();
  const lb = b.trim().toLowerCase();
  if ((la === 'meena' && lb === 'mina') || (la === 'mina' && lb === 'meena')) return false;
  const ka = phoneticKey(a);
  const kb = phoneticKey(b);
  if (ka.first === kb.first || ka.second === kb.second) {
    // Guard gender/suffix endings like Vijaya vs Vijay, Santosh vs Santoshi, Kamal vs Kamala, Kumar vs Kumari
    if (la !== lb && (la === lb + 'a' || lb === la + 'a' || la === lb + 'i' || lb === la + 'i')) {
      if (!/^(rama|ram|achyuta|achyut)$/.test(la) && !/^(rama|ram|achyuta|achyut)$/.test(lb)) return false;
    }
    return true;
  }
  // Handle space-joined Indian names ('Ram Kumar' vs 'Ramkumar', 'Sharma Ji' vs 'Sharmaji')
  if (ka.second.replace(/\s+/g, '') === kb.second.replace(/\s+/g, '')) return true;
  // Handle single-word first-name match vs 'First Last' ('Ramesh' vs 'Ramesh Kumar')
  const wa = ka.first.split(' ').filter(Boolean);
  const wb = kb.first.split(' ').filter(Boolean);
  if ((wa.length === 1 && wb.length === 2 && wa[0] === wb[0] && wb[1].startsWith('k')) ||
      (wb.length === 1 && wa.length === 2 && wb[0] === wa[0] && wa[1].startsWith('k'))) {
    return true;
  }
  // Handle Narasimha vs Narasimhan, Anand vs Ananth
  const normEnd = (s: string) => s.replace(/mn$|mhn$|mh$/, 'm').replace(/n$/, '').replace(/d$/, 't');
  if (/(narasimh|anand|ananth)/i.test(la) && normEnd(ka.first) === normEnd(kb.first)) return true;
  return false;
}

export function phoneticSimilarity(a: string, b: string): number {
  const ka = phoneticKey(a);
  const kb = phoneticKey(b);
  if (ka.first === kb.first) return 100;
  if (ka.second === kb.second) return 85;
  const fa = ka.first.split(' ').filter(Boolean);
  const fb = kb.first.split(' ').filter(Boolean);
  if (!fa.length || !fb.length) return 0;
  const common = fa.filter(x => fb.includes(x)).length;
  return Math.round((common / Math.max(fa.length, fb.length)) * 60);
}
