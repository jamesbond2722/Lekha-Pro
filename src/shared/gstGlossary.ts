/**
 * gstGlossary.ts
 * Plain-language labels, tooltip explainers, and multilingual (EN / HI / KN)
 * accounting & GST glossary entries (Phase 10A).
 * Pure data + pure functions — no React, no database. Rule: Strictly <= 300 lines.
 */

export interface PlainRuleLabel {
  /** Words a shopkeeper understands. */
  plain: string;
  /** Legal reference, shown in small muted text for accountants. */
  legal: string;
}

export const ITC_RULE_LABELS = {
  rule42: {
    plain: 'Common input tax: split between taxable and exempt sales',
    legal: 'Rule 42',
  },
  rule43: {
    plain: 'Machinery / equipment tax credit (spread over 5 years)',
    legal: 'Rule 43',
  },
  rule37: {
    plain: 'Unpaid supplier bills (180 days) / supplier did not file',
    legal: 'Rule 37 / 37A',
  },
} as const satisfies Record<string, PlainRuleLabel>;

export interface MultilingualGlossaryEntry {
  term: string;
  pattern: RegExp;
  en: string;
  hi: string;
  kn: string;
}

export const GLOSSARY_ENTRIES: ReadonlyArray<MultilingualGlossaryEntry> = [
  {
    term: 'IRN',
    pattern: /\bIRN\b/,
    en: 'IRN: the unique 64-character Invoice Reference Number issued by the GST e-Invoice portal.',
    hi: 'IRN: जीएसटी ई-इनवॉइस पोर्टल द्वारा जारी 64-अक्षरों का अनूठा इनवॉइस रेफ़रेंस नंबर।',
    kn: 'IRN: ಜಿಎಸ್‌ಟಿ ಇ-ಇನ್‌ವಾಯ್ಸ್ ಪೋರ್ಟಲ್ ನೀಡುವ 64-ಅಕ್ಷರಗಳ ವಿಶಿಷ್ಟ ಇನ್‌ವಾಯ್ಸ್ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ.'
  },
  {
    term: 'IRP',
    pattern: /\bIRP\b/,
    en: 'IRP (Invoice Registration Portal): the official government portal that validates e-Invoices and returns the IRN and signed QR.',
    hi: 'IRP (इनवॉइस रजिस्ट्रेशन पोर्टल): आधिकारिक सरकारी पोर्टल जो ई-इनवॉइस सत्यापित कर IRN और Signed QR देता है।',
    kn: 'IRP (ಇನ್‌ವಾಯ್ಸ್ ನೋಂದಣಿ ಪೋರ್ಟಲ್): ಇ-ಇನ್‌ವಾಯ್ಸ್ ಪರಿಶೀಲಿಸಿ IRN ಮತ್ತು Signed QR ನೀಡುವ ಸರ್ಕಾರಿ ಪೋರ್ಟಲ್.'
  },
  {
    term: 'Ack No',
    pattern: /\bAck\s*No\b/i,
    en: 'Ack No: the acknowledgement number issued by the IRP when an e-Invoice is registered.',
    hi: 'Ack No: ई-इनवॉइस पंजीकृत होने पर IRP द्वारा दिया गया पावती (एक्नॉलेजमेंट) नंबर।',
    kn: 'Ack No: ಇ-ಇನ್‌ವಾಯ್ಸ್ ನೋಂದಾಯಿಸಿದಾಗ IRP ನೀಡುವ ಸ್ವೀಕೃತಿ ಸಂಖ್ಯೆ.'
  },
  {
    term: 'Part-A',
    pattern: /\bPart-A\b/i,
    en: 'Part-A: the invoice, seller, buyer, HSN, and consignment value section of an E-Way Bill.',
    hi: 'Part-A: ई-वे बिल का वह भाग जिसमें बिल, विक्रेता, क्रेता, HSN और माल के मूल्य का विवरण होता है।',
    kn: 'Part-A: ಇ-ವೇ ಬಿಲ್‌ನ ಬಿಲ್, ಮಾರಾಟಗಾರ, ಖರೀದಿದಾರ, HSN ಮತ್ತು ಸರಕು ಮೌಲ್ಯದ ವಿಭಾಗ.'
  },
  {
    term: 'Part-B',
    pattern: /\bPart-B\b/i,
    en: 'Part-B: the transport mode, vehicle number, and LR/transport document section of an E-Way Bill (updated when vehicles change).',
    hi: 'Part-B: ई-वे बिल का परिवहन मोड, वाहन नंबर और LR विवरण वाला भाग (वाहन बदलने पर अपडेट होता है)।',
    kn: 'Part-B: ಇ-ವೇ ಬಿಲ್‌ನ ಸಾರಿಗೆ ವಿಧಾನ, ವಾಹನ ಸಂಖ್ಯೆ ಮತ್ತು LR ವಿವರಗಳ ವಿಭಾಗ (ವಾಹನ ಬದಲಾದಾಗ ನವೀಕರಿಸಲಾಗುತ್ತದೆ).'
  },
  {
    term: 'SupTyp',
    pattern: /\bSupTyp\b/,
    en: 'SupTyp (Supply Type): the INV-01 code telling the portal whether a sale is B2B, SEZWP, SEZWOP, EXPWP, EXPWOP, or DEXP.',
    hi: 'SupTyp (सप्लाई प्रकार): INV-01 कोड जो बताता है कि बिक्री B2B, SEZ, निर्यात या डीम्ड एक्सपोर्ट है।',
    kn: 'SupTyp (ಪೂರೈಕೆ ಪ್ರಕಾರ): ಮಾರಾಟವು B2B, SEZ, ರಫ್ತು ಅಥವಾ ಡೀಮ್ಡ್ ಎಕ್ಸ್‌ಪೋರ್ಟ್ ಎಂದು ತಿಳಿಸುವ INV-01 ಕೋಡ್.'
  },
  {
    term: 'RCM',
    pattern: /\bRCM\b/,
    en: 'RCM (reverse charge): you pay the GST yourself instead of the supplier.',
    hi: 'RCM (रिवर्स चार्ज): आपूर्तिकर्ता के बजाय खरीदार स्वयं सरकार को जीएसटी जमा करता है।',
    kn: 'RCM (ರಿವರ್ಸ್ ಚಾರ್ಜ್): ಪೂರೈಕೆದಾರರ ಬದಲು ಖರೀದಿದಾರರೇ ನೇರವಾಗಿ ಜಿಎಸ್‌ಟಿ ಪಾವತಿಸುವ ವಿಧಾನ.'
  },
  {
    term: 'SEZ',
    pattern: /\bSEZ\b/,
    en: 'SEZ (Special Economic Zone): notified trade zones where supplies are zero-rated (with or without payment of IGST).',
    hi: 'SEZ (विशेष आर्थिक क्षेत्र): अधिसूचित क्षेत्र जहाँ की गई आपूर्ति ज़ीरो-रेटेड (IGST सहित या बिना) होती है।',
    kn: 'SEZ (ವಿಶೇಷ ಆರ್ಥಿಕ ವಲಯ): ಶೂನ್ಯ-ದರದ (IGST ಪಾವತಿಯೊಂದಿಗೆ ಅಥವಾ ರಹಿತವಾಗಿ) ಪೂರೈಕೆ ನಡೆಯುವ ವಲಯ.'
  },
  {
    term: 'deemed export',
    pattern: /\bdeemed export\b/i,
    en: 'Deemed export (DEXP): notified domestic supplies in India (e.g. to EOU/Advance Authorisation holders) treated like exports under GST.',
    hi: 'डीम्ड एक्सपोर्ट (DEXP): भारत के भीतर अधिसूचित आपूर्तियाँ जिन्हें जीएसटी में निर्यात के समान माना जाता है।',
    kn: 'ಡೀಮ್ಡ್ ಎಕ್ಸ್‌ಪೋರ್ಟ್ (DEXP): ಭಾರತದ ಒಳಗೆ ನಡೆಯುವ ಆದರೆ ಜಿಎಸ್‌ಟಿ ಅಡಿ ರಫ್ತು ಎಂದು ಪರಿಗಣಿಸುವ ಪೂರೈಕೆಗಳು.'
  },
  {
    term: 'effective rate',
    pattern: /\beffective rate\b/i,
    en: 'Effective rate: total value divided by total quantity (including free quantity), rounded to the nearest paisa.',
    hi: 'प्रभावी दर (Effective rate): कुल राशि को कुल मात्रा (मुफ़्त मात्रा सहित) से भाग देने पर प्राप्त वास्तविक दर।',
    kn: 'ಪರಿಣಾಮಕಾರಿ ದರ (Effective rate): ಒಟ್ಟು ಮೌಲ್ಯವನ್ನು ಒಟ್ಟು ಪ್ರಮಾಣದಿಂದ (ಉಚಿತ ಪ್ರಮಾಣ ಸೇರಿಸಿ) ಭಾಗಿಸಿದಾಗ ಸಿಗುವ ನೈಜ ದರ.'
  },
  {
    term: 'margin',
    pattern: /\bmargin\b/i,
    en: 'Margin: sales value minus cost of goods sold, shown both in rupees and as a percentage of sales.',
    hi: 'मार्जिन (Margin): बिक्री मूल्य में से क्रय लागत घटाने के बाद बचा मुनाफ़ा (रुपये और प्रतिशत में)।',
    kn: 'ಮಾರ್ಜಿನ್ (Margin): ಮಾರಾಟದ ಮೌಲ್ಯದಿಂದ ಖರೀದಿ ವೆಚ್ಚವನ್ನು ಕಳೆದ ನಂತರ ಉಳಿಯುವ ಲಾಭ (ರೂಪಾಯಿ ಮತ್ತು ಶೇಕಡಾವಾರು).'
  },
  {
    term: 'hub',
    pattern: /\bhub\b/i,
    en: 'Hub: a grouped workspace screen (Sales, Purchase, Stock, Accounts, Tax, or Data) that holds related entries in one sidebar item.',
    hi: 'हब (Hub): संबंधित कार्यों और रिपोर्टों को एक साथ रखने वाला समूहित वर्कस्पेस स्क्रीन।',
    kn: 'ಹಬ್ (Hub): ಸಂಬಂಧಿತ ಕಾರ್ಯಗಳು ಮತ್ತು ವರದಿಗಳನ್ನು ಒಂದೇ ಸೈಡ್‌ಬಾರ್ ವಿಭಾಗದಲ್ಲಿ ಒಟ್ಟುಗೂಡಿಸುವ ಸ್ಕ್ರೀನ್.'
  },
  {
    term: 'IMS',
    pattern: /\bIMS\b/,
    en: 'IMS: the GST portal page where you accept, reject or hold your suppliers\' invoices and credit notes.',
    hi: 'IMS: जीएसटी पोर्टल का वह पेज जहाँ आप आपूर्तिकर्ताओं के बिल स्वीकार, अस्वीकार या होल्ड करते हैं।',
    kn: 'IMS: ಪೂರೈಕೆದಾರರ ಬಿಲ್‌ಗಳನ್ನು ಸ್ವೀಕರಿಸಲು, ತಿರಸ್ಕರಿಸಲು ಅಥವಾ ತಡೆಹಿಡಿಯಲು ಇರುವ ಜಿಎಸ್‌ಟಿ ಪೋರ್ಟಲ್ ಪುಟ.'
  },
  {
    term: 'DRC-01B',
    pattern: /\bDRC-01B\b/,
    en: 'DRC-01B: a notice on the GST portal when the sales tax in your returns does not match.',
    hi: 'DRC-01B: जीएसटी पोर्टल नोटिस जब आपके रिटर्न में बिक्री कर का मिलान नहीं होता।',
    kn: 'DRC-01B: ನಿಮ್ಮ ರಿಟರ್ನ್ಸ್‌ನಲ್ಲಿ ಮಾರಾಟ ತೆರಿಗೆ ಹೊಂದಾಣಿಕೆಯಾಗದಿದ್ದಾಗ ಬರುವ ಜಿಎಸ್‌ಟಿ ನೋಟಿಸ್.'
  },
  {
    term: 'DRC-01C',
    pattern: /\bDRC-01C\b/,
    en: 'DRC-01C: a notice on the GST portal when you claimed more input tax credit than your suppliers reported.',
    hi: 'DRC-01C: जीएसटी पोर्टल नोटिस जब आपने आपूर्तिकर्ताओं द्वारा रिपोर्ट किए गए ITC से अधिक दावा किया हो।',
    kn: 'DRC-01C: ಪೂರೈಕೆದಾರರು ವರದಿ ಮಾಡಿದ್ದಕ್ಕಿಂತ ಹೆಚ್ಚು ITC ಕ್ಲೈಮ್ ಮಾಡಿದಾಗ ಬರುವ ಜಿಎಸ್‌ಟಿ ನೋಟಿಸ್.'
  },
  {
    term: 'GSTR-2B',
    pattern: /\bGSTR-2B\b/,
    en: 'GSTR-2B: a monthly statement on the GST portal listing the purchases your suppliers reported.',
    hi: 'GSTR-2B: जीएसटी पोर्टल का मासिक विवरण जिसमें आपके आपूर्तिकर्ताओं द्वारा दर्ज खरीद दिखती है।',
    kn: 'GSTR-2B: ನಿಮ್ಮ ಪೂರೈಕೆದಾರರು ವರದಿ ಮಾಡಿದ ಖರೀದಿಗಳ ಮಾಸಿಕ ಜಿಎಸ್‌ಟಿ ಪೋರ್ಟಲ್ ವಿವರ.'
  },
  {
    term: 'GSTR-3B',
    pattern: /\bGSTR-3B\b/,
    en: 'GSTR-3B: the monthly summary return in which you pay your GST.',
    hi: 'GSTR-3B: मासिक सारांश रिटर्न जिसके माध्यम से आप जीएसटी का भुगतान करते हैं।',
    kn: 'GSTR-3B: ನೀವು ಜಿಎಸ್‌ಟಿ ಪಾವತಿಸುವ ಮಾಸಿಕ ಸಾರಾಂಶ ರಿಟರ್ನ್.'
  },
  {
    term: 'ITC',
    pattern: /\bITC\b/,
    en: 'ITC (input tax credit): GST you paid on purchases that you can deduct from the GST you collect on sales.',
    hi: 'ITC (इनपुट टैक्स क्रेडिट): खरीद पर चुकाया गया जीएसटी जिसे बिक्री जीएसटी से घटाया जा सकता है।',
    kn: 'ITC (ಇನ್‌ಪುಟ್ ಟ್ಯಾಕ್ಸ್ ಕ್ರೆಡಿಟ್): ಖರೀದಿಯ ಮೇಲೆ ಪಾವತಿಸಿದ ಜಿಎಸ್‌ಟಿಯನ್ನು ಮಾರಾಟದ ಜಿಎಸ್‌ಟಿಯಿಂದ ಕಳೆಯುವ ಸೌಲಭ್ಯ.'
  },
  {
    term: 'LUT',
    pattern: /\bLUT\b/,
    en: 'LUT (letter of undertaking): lets you export without paying IGST first.',
    hi: 'LUT (लेटर ऑफ़ अंडरटेकिंग): इसके द्वारा आप पहले IGST चुकाए बिना निर्यात कर सकते हैं।',
    kn: 'LUT (ಲೆಟರ್ ಆಫ್ ಅಂಡರ್‌ಟೇಕಿಂಗ್): ಮೊದಲೇ IGST ಪಾವತಿಸದೆ ರಫ್ತು ಮಾಡಲು ಅನುಮತಿಸುವ ಪತ್ರ.'
  }
];

/**
 * One-line meanings for the GST codes found in `text`, one per line, for use in
 * a title tooltip. Returns undefined when the text has no known code.
 */
export function explainGstTerms(text: string, lang: 'en' | 'hi' | 'kn' = 'en'): string | undefined {
  const found = GLOSSARY_ENTRIES.filter((t) => t.pattern.test(text ?? '')).map((t) => t[lang] || t.en);
  return found.length > 0 ? found.join('\n') : undefined;
}
