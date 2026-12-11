/**
 * Converts Devanagari digits (०-९) and Hindi accounting/command phrases into
 * clean Roman script so Whisper `-l hi` output parses through the exact same
 * deterministic grammar as English and Hinglish.
 */

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

const WORD_DICTIONARY: Record<string, string> = {
  // Numbers
  'शून्य': 'shunya', 'एक': 'ek', 'दो': 'do', 'तीन': 'teen', 'चार': 'char',
  'पाँच': 'paanch', 'पांच': 'paanch', 'छह': 'che', 'छः': 'che', 'सात': 'saat',
  'आठ': 'aath', 'नौ': 'nau', 'दस': 'das', 'बीस': 'bees', 'तीस': 'tees',
  'चालीस': 'chalis', 'पचास': 'pachas', 'साठ': 'saath', 'सत्तर': 'sattar',
  'अस्सी': 'assi', 'नब्बे': 'nabbe',
  'सौ': 'sau', 'हज़ार': 'hazaar', 'हजार': 'hazaar', 'लाख': 'lakh', 'करोड़': 'crore',
  'डेढ़': 'dedh', 'ढाई': 'dhai', 'सवा': 'sava', 'साढ़े': 'saade', 'पौने': 'paune',
  // Currency & Modes
  'रुपये': 'rupaye', 'रुपए': 'rupaye', 'रुपया': 'rupaye', 'पैसे': 'paise',
  'कैश': 'cash', 'नकद': 'naqad', 'नगद': 'nagad', 'बैंक': 'bank',
  'खाते': 'khate', 'यूपीआई': 'upi', 'चेक': 'cheque', 'जीपे': 'gpay',
  // Verbs & Intents
  'मिला': 'mila', 'मिले': 'mile', 'मिली': 'mili', 'आया': 'aaya', 'आए': 'aaye', 'लिया': 'liya',
  'दिया': 'diya', 'दिए': 'diye', 'भरा': 'bhara', 'पेमेंट': 'payment', 'रसीद': 'receipt',
  'बैलेंस': 'balance', 'बाकी': 'baaki', 'बकाया': 'baaki', 'कितना': 'kitna',
  'बताओ': 'batao', 'हिसाब': 'hisaab',
  'बिक्री': 'sales', 'सेल्स': 'sales', 'खरीदी': 'purchases', 'परचेज': 'purchases',
  'स्टॉक': 'stock', 'जीएसटी': 'gst', 'टैक्स': 'tax',
  // Dates & Control
  'आज': 'aaj', 'कल': 'kal', 'परसों': 'parso', 'महीने': 'month', 'इस': 'this', 'पिछले': 'last',
  'रद्द': 'rad', 'कैंसल': 'cancel', 'हाँ': 'haan', 'हां': 'haan', 'ठीक': 'theek',
  // Postpositions & Connectors
  'से': 'se', 'को': 'ko', 'का': 'ka', 'की': 'ki', 'के': 'ke', 'में': 'mein', 'है': 'hai', 'हैं': 'hai',
};

const CONSONANTS: Record<string, string> = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ng',
  'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'ny',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
  'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
  'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
  'क़': 'q', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'ड़': 'r', 'ढ़': 'rh', 'फ़': 'f',
};

const VOWELS: Record<string, string> = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo',
  'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऋ': 'ri',
};

const MATRAS: Record<string, string> = {
  'ा': 'a', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo',
  'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ृ': 'ri',
  'ं': 'n', 'ँ': 'n', 'ः': 'h', '्': '',
};

export function hasDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text || '');
}

function transliterateWordFallback(word: string): string {
  let out = '';
  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    const next = word[i + 1] || '';
    if (ch in DEVANAGARI_DIGITS) {
      out += DEVANAGARI_DIGITS[ch];
      continue;
    }
    if (ch in VOWELS) {
      out += VOWELS[ch];
      continue;
    }
    if (ch in CONSONANTS) {
      out += CONSONANTS[ch];
      if (next === '्') {
        i++; // virama suppresses inherent 'a'
      } else if (next in MATRAS) {
        out += MATRAS[next];
        i++;
      } else if (i < word.length - 1) {
        out += 'a';
      }
      continue;
    }
    if (ch in MATRAS) {
      out += MATRAS[ch];
      continue;
    }
    out += ch;
  }
  return out;
}

export function normalizeDevanagariToRoman(raw: string): string {
  if (!hasDevanagari(raw)) return raw;
  const digitsFixed = raw.replace(/[०-९]/g, (d) => DEVANAGARI_DIGITS[d] || d);
  const tokens = digitsFixed.split(/(\s+)/);
  return tokens
    .map((tok) => {
      if (!tok || /^\s+$/.test(tok)) return tok;
      const stripped = tok.replace(/[।,?!.]+$/g, '');
      if (stripped in WORD_DICTIONARY) {
        return WORD_DICTIONARY[stripped];
      }
      if (hasDevanagari(stripped)) {
        return transliterateWordFallback(stripped);
      }
      return tok;
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}
