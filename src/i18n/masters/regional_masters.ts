/** Curated core Chart of Accounts group & ledger translations for MR, TA, TE, GU, BN, ML */
export const REGIONAL_MASTER_NAMES: Partial<Record<'mr' | 'ta' | 'te' | 'gu' | 'bn' | 'ml', Record<string, string>>> = {
  mr: {
    'Capital Account': 'भांडवल खाते', 'Current Assets': 'चालू मालमत्ता', 'Current Liabilities': 'चालू दायित्वे',
    'Direct Expenses': 'प्रत्यक्ष खर्च', 'Indirect Expenses': 'अप्रत्यक्ष खर्च', 'Indirect Incomes': 'अप्रत्यक्ष उत्पन्न',
    'Fixed Assets': 'स्थिर मालमत्ता', 'Bank Accounts': 'बँक खाती', 'Cash-in-Hand': 'रोख शिल्लक',
    'Sundry Debtors': 'विविध ऋणको (ग्राहक)', 'Sundry Creditors': 'विविध धनको (पुरवठादार)',
    'Sales Accounts': 'विक्री खाती', 'Purchase Accounts': 'खरेदी खाती', 'Duties & Taxes': 'कर व शुल्क',
    'Cash': 'रोख', 'Profit & Loss A/c': 'नफा-तोटा खाते', 'Sales': 'विक्री', 'Purchases': 'खरेदी',
    'Input CGST': 'इनपुट CGST', 'Input SGST': 'इनपुट SGST', 'Output CGST': 'आउटपुट CGST', 'Output SGST': 'आउटपुट SGST'
  },
  ta: {
    'Capital Account': 'முதல் கணக்கு', 'Current Assets': 'நடப்புச் சொத்துக்கள்', 'Current Liabilities': 'நடப்புப் பொறுப்புகள்',
    'Direct Expenses': 'நேரடி செலவுகள்', 'Indirect Expenses': 'மறைமுக செலவுகள்', 'Indirect Incomes': 'மறைமுக வருமானம்',
    'Fixed Assets': 'நிலைச் சொத்துக்கள்', 'Bank Accounts': 'வங்கிக் கணக்குகள்', 'Cash-in-Hand': 'கையில் உள்ள ரொக்கம்',
    'Sundry Debtors': 'கடனாளிகள்', 'Sundry Creditors': 'கடனீந்தோர்',
    'Sales Accounts': 'விற்பனைக் கணக்குகள்', 'Purchase Accounts': 'கொள்முதல் கணக்குகள்', 'Duties & Taxes': 'வரிகள்',
    'Cash': 'ரொக்கம்', 'Profit & Loss A/c': 'லாப நட்டக் கணக்கு', 'Sales': 'விற்பனை', 'Purchases': 'கொள்முதல்'
  },
  te: {
    'Capital Account': 'మూలధన ఖాతా', 'Current Assets': 'ప్రస్తుత ఆస్తులు', 'Current Liabilities': 'ప్రస్తుత బాధ్యతలు',
    'Direct Expenses': 'ప్రత్యక్ష ఖర్చులు', 'Indirect Expenses': 'పరోక్ష ఖర్చులు', 'Indirect Incomes': 'పరోక్ష ఆదాయాలు',
    'Fixed Assets': 'స్థిర ఆస్తులు', 'Bank Accounts': 'బ్యాంకు ఖాతాలు', 'Cash-in-Hand': 'చేతిలో నగదు',
    'Sundry Debtors': 'వివిధ రుణగ్రస్తులు', 'Sundry Creditors': 'వివిధ రుణదాతలు',
    'Sales Accounts': 'అమ్మకాల ఖాతాలు', 'Purchase Accounts': 'కొనుగోలు ఖాతాలు', 'Duties & Taxes': 'సుంకాలు & పన్నులు',
    'Cash': 'నగదు', 'Profit & Loss A/c': 'లాభ-నష్టాల ఖాతా', 'Sales': 'అమ్మకాలు', 'Purchases': 'కొనుగోళ్లు'
  },
  gu: {
    'Capital Account': 'મૂડી ખાતું', 'Current Assets': 'ચાલુ મિલકતો', 'Current Liabilities': 'ચાલુ જવાબદારીઓ',
    'Direct Expenses': 'પ્રત્યક્ષ ખર્ચ', 'Indirect Expenses': 'પરોક્ષ ખર્ચ', 'Indirect Incomes': 'પરોક્ષ આવક',
    'Fixed Assets': 'સ્થિર મિલકતો', 'Bank Accounts': 'બેંક ખાતા', 'Cash-in-Hand': 'હાથ પર રોકડ',
    'Sundry Debtors': 'વિવિધ દેવાદારો', 'Sundry Creditors': 'વિવિધ લેણદારો',
    'Sales Accounts': 'વેચાણ ખાતા', 'Purchase Accounts': 'ખરીદ ખાતા', 'Duties & Taxes': 'વેરા અને કર',
    'Cash': 'રોકડ', 'Profit & Loss A/c': 'નફા-નુકસાન ખાતું', 'Sales': 'વેચાણ', 'Purchases': 'ખરીદી'
  },
  bn: {
    'Capital Account': 'মূলধন হিসাব', 'Current Assets': 'চলতি সম্পদ', 'Current Liabilities': 'চলতি দায়',
    'Direct Expenses': 'প্রত্যক্ষ খরচ', 'Indirect Expenses': 'পরোক্ষ খরচ', 'Indirect Incomes': 'পরোক্ষ আয়',
    'Fixed Assets': 'স্থায়ী সম্পদ', 'Bank Accounts': 'ব্যাংক হিসাব', 'Cash-in-Hand': 'হাতে নগদ',
    'Sundry Debtors': 'বিবিধ দেনাদার', 'Sundry Creditors': 'বিবিধ পাওনাদার',
    'Sales Accounts': 'বিক্রয় হিসাব', 'Purchase Accounts': 'ক্রয় হিসাব', 'Duties & Taxes': 'কর ও শুল্ক',
    'Cash': 'নগদ', 'Profit & Loss A/c': 'লাভ-ক্ষতি হিসাব', 'Sales': 'বিক্রয়', 'Purchases': 'ক্রয়'
  },
  ml: {
    'Capital Account': 'മൂലധന അക്കൗണ്ട്', 'Current Assets': 'നിലവിലെ ആസ്തികൾ', 'Current Liabilities': 'നിലവിലെ ബാധ്യതകൾ',
    'Direct Expenses': 'നേരിട്ടുള്ള ചെലവുകൾ', 'Indirect Expenses': 'പരോക്ഷ ചെലവുകൾ', 'Indirect Incomes': 'പരോക്ഷ വരുമാനം',
    'Fixed Assets': 'സ്ഥിര ആസ്തികൾ', 'Bank Accounts': 'ബാങ്ക് അക്കൗണ്ടുകൾ', 'Cash-in-Hand': 'കയ്യിലുള്ള പണം',
    'Sundry Debtors': 'കടക്കാർ (ഉപഭോക്താക്കൾ)', 'Sundry Creditors': 'വിവിധ കടം കൊടുത്തവർ',
    'Sales Accounts': 'വിൽപ്പന അക്കൗണ്ടുകൾ', 'Purchase Accounts': 'വാങ്ങൽ അക്കൗണ്ടുകൾ', 'Duties & Taxes': 'നികുതികളും തീരുവകളും',
    'Cash': 'പണം (ക്യാഷ്)', 'Profit & Loss A/c': 'ലാഭ-നഷ്ട അക്കൗണ്ട്', 'Sales': 'വിൽപ്പന', 'Purchases': 'വാങ്ങൽ'
  }
};
