/**
 * LekhaPro: Core Screen-Aware & Getting Started Help Topics (Part F, Section F3)
 * Multilingual (`en`, `hi`, `kn`). Shortcuts use `{shortcut:<id>}` tokens;
 * statutory values use `{stat:<key>}` tokens (Rule 16). Strictly < 300 lines.
 */

import type { HelpTopicEntry } from './helpTopicsRegistry';

export const CORE_HELP_TOPICS: HelpTopicEntry[] = [
  {
    id: 'help_dashboard',
    category: 'this_screen',
    screenIds: ['dashboard', 'home'],
    shortcutIds: ['f1_help', 'ctrl_slash_help', 'goto_search'],
    keywords: ['home', 'gateway', 'needs attention', 'cash', 'bank', 'arrows'],
    en: {
      title: 'Home Gateway & Needs Attention',
      summary: 'Your starting screen showing live Cash & Bank balances, overdue bills, and quick actions.',
      steps: [
        'Use Arrow keys to move across the sidebar, period selector, quick actions, and summary cards.',
        'Check the Needs Attention area for unbooked depreciation, overdue receivables, or pending backups.',
        'Press {shortcut:ctrl_slash_help} anytime to search every keyboard shortcut for the active screen.'
      ],
      reviewStatus: 'verified'
    },
    hi: {
      title: 'होम गेटवे और मुख्य सूचनाएं',
      summary: 'आपकी मुख्य स्क्रीन जहाँ नकद, बैंक शेष और जरूरी कार्य दिखते हैं।',
      steps: [
        'तीर कुंजियों (Arrow keys) से साइडबार, कार्ड और क्विक एक्शन के बीच जाएं।',
        'आवश्यक ध्यान सूची में बकाया बिल, मूल्यह्रास और बैकअप स्थिति देखें।',
        'सभी शॉर्टकट देखने के लिए {shortcut:ctrl_slash_help} दबाएं।'
      ],
      reviewStatus: 'draft, owner to review'
    },
    kn: {
      title: 'ಮುಖಪುಟ ಮತ್ತು ಪ್ರಮುಖ ಸೂಚನೆಗಳು',
      summary: 'ನಗದು, ಬ್ಯಾಂಕ್ ಶಿಲ್ಕು ಮತ್ತು ಬಾಕಿ ಕಾರ್ಯಗಳನ್ನು ತೋರಿಸುವ ಮುಖ್ಯ ಪರದೆ.',
      steps: [
        'ಬಾಣದ ಕೀಲಿಗಳನ್ನು (Arrow keys) ಬಳಸಿ ಸೈಡ್‌ಬಾರ್, ಕಾರ್ಡ್ ಮತ್ತು ಮೆನು ನಡುವೆ ಚಲಿಸಿ.',
        'ಗಮನಿಸಬೇಕಾದ ಪಟ್ಟಿಯಲ್ಲಿ ಬಾಕಿ ಬಿಲ್ಲುಗಳು, ಸವಕಳಿ ಮತ್ತು ಬ್ಯಾಕಪ್ ಸ್ಥಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.',
        'ಎಲ್ಲಾ ಶಾರ್ಟ್‌ಕಟ್‌ಗಳನ್ನು ನೋಡಲು {shortcut:ctrl_slash_help} ಒತ್ತಿರಿ.'
      ],
      reviewStatus: 'draft, owner to review'
    }
  },
  {
    id: 'help_vouchers',
    category: 'this_screen',
    screenIds: ['vouchers', 'voucher_entry'],
    shortcutIds: ['f8_sales', 'f9_purchase', 'f7_journal', 'voucher_save'],
    keywords: ['voucher', 'invoice', 'discount', 'itc', 'gst', 'purchase', 'sales', 'capital goods'],
    en: {
      title: 'Recording Vouchers, Discounts & ITC Checks',
      summary: 'Pass Sales, Purchase, Receipt, Payment, Journal, or Contra vouchers with automatic GST and ITC checks.',
      steps: [
        'Enter item-level trade discounts (% or Rs) directly in the row; trade discount reduces taxable value before GST.',
        'On Purchase vouchers, eligible lines show a quiet green ITC chip; blocked credit opens one check dialog to expense GST.',
        'For Capital Goods purchases, choose either Take ITC or Capitalise GST into asset cost, then press {shortcut:voucher_save} to save.'
      ],
      reviewStatus: 'verified'
    },
    hi: {
      title: 'वाउचर, छूट और ITC जांच दर्ज करना',
      summary: 'स्वचालित GST और ITC जांच के साथ बिक्री, खरीद, रसीद, भुगतान और जर्नल वाउचर बनाएं।',
      steps: [
        'प्रत्येक आइटम पर ट्रेड डिस्काउंट (% या रुपये) सीधे पंक्ति में लिखें; यह GST से पहले कर योग्य मूल्य कम करता है।',
        'खरीद वाउचर पर अवरुद्ध क्रेडिट होने पर एक जांच संवाद खुलता है जहाँ आप GST को खर्च में जोड़ सकते हैं।',
        'कैपिटल गुड्स पर ITC लें या GST को संपत्ति लागत में जोड़ें चुनें, फिर {shortcut:voucher_save} दबाकर सहेजें।'
      ],
      reviewStatus: 'draft, owner to review'
    },
    kn: {
      title: 'ವೌಚರ್, ರಿಯಾಯಿತಿ ಮತ್ತು ITC ಪರಿಶೀಲನೆ',
      summary: 'ಸ್ವಯಂಚಾಲಿತ GST ಮತ್ತು ITC ಪರಿಶೀಲನೆಯೊಂದಿಗೆ ಮಾರಾಟ, ಖರೀದಿ, ರಸೀದಿ ಮತ್ತು ಜರ್ನಲ್ ದಾಖಲಿಸಿ.',
      steps: [
        'ಪ್ರತಿ ವಸ್ತುವಿನ ಟ್ರೇಡ್ ಡಿಸ್ಕೌಂಟ್ (% ಅಥವಾ ರೂ.) ನೇರವಾಗಿ ಸಾಲಿನಲ್ಲಿ ನಮೂದಿಸಿ; ಇದು GST ಗೂ ಮುನ್ನ ತೆರಿಗೆ ಮೌಲ್ಯವನ್ನು ಕಡಿಮೆ ಮಾಡುತ್ತದೆ.',
        'ಖರೀದಿ ವೌಚರ್‌ನಲ್ಲಿ ನಿರ್ಬಂಧಿತ ITC ಇದ್ದರೆ GST ಅನ್ನು ಖರ್ಚಿಗೆ ಸೇರಿಸಲು ಒಂದು ಪರಿಶೀಲನಾ ಪೆಟ್ಟಿಗೆ ತೆರೆಯುತ್ತದೆ.',
        'ಬಂಡವಾಳ ಸರಕುಗಳಿಗೆ ITC ಪಡೆಯಿರಿ ಅಥವಾ ಆಸ್ತಿ ವೆಚ್ಚಕ್ಕೆ ಸೇರಿಸಿ ಆಯ್ಕೆಮಾಡಿ, ನಂತರ {shortcut:voucher_save} ಒತ್ತಿ ಉಳಿಸಿ.'
      ],
      reviewStatus: 'draft, owner to review'
    }
  },
  {
    id: 'help_registers',
    category: 'this_screen',
    screenIds: ['daybook', 'ledgerstatement', 'billsoutstanding', 'trialbalance', 'stocksummary'],
    shortcutIds: ['list_mark_space', 'alt_e_export', 'ctrl_f2_period'],
    keywords: ['day book', 'ledger', 'monthly', 'space', 'mark', 'export', 'excel', 'filter'],
    en: {
      title: 'Registers, Space Marking & Typed Exports',
      summary: 'Navigate Day Book, Ledger Vouchers, Monthly Summary, and Outstanding Bills with keyboard and mouse.',
      steps: [
        'Press {shortcut:list_mark_space} to mark rows with a colour bar and view live Dr/Cr totals in the bottom Selection Tray.',
        'Switch between Summary and Detailed or Vouchers and Monthly from the unified top toolbar.',
        'Press {shortcut:alt_e_export} to export cleanly formatted Excel (.xlsx), CSV, or PDF files to your chosen folder.'
      ],
      reviewStatus: 'verified'
    },
    hi: {
      title: 'रजिस्टर, स्पेस मार्किंग और एक्सेल निर्यात',
      summary: 'डे बुक, लेजर वाउचर, मासिक सारांश और बकाया बिलों को कीबोर्ड और माउस से आसानी से देखें।',
      steps: [
        'पंक्तियों को रंगीन बार से चिह्नित करने और नीचे कुल डेबिट/क्रेडिट देखने के लिए {shortcut:list_mark_space} दबाएं।',
        'शीर्ष टूलबार से सारांश/विस्तृत या वाउचर/मासिक दृश्य बदलें।',
        'अपनी चुनी हुई फ़ोल्डर में साफ Excel (.xlsx), CSV या PDF सहेजने के लिए {shortcut:alt_e_export} दबाएं।'
      ],
      reviewStatus: 'draft, owner to review'
    },
    kn: {
      title: 'ರಿಜಿಸ್ಟರ್‌ಗಳು, ಸ್ಪೇಸ್ ಮಾರ್ಕಿಂಗ್ ಮತ್ತು ಎಕ್ಸೆಲ್ ರಫ್ತು',
      summary: 'ಡೇ ಬುಕ್, ಲೆಡ್ಜರ್ ವೌಚರ್, ಮಾಸಿಕ ಸಾರಾಂಶ ಮತ್ತು ಬಾಕಿ ಬಿಲ್ಲುಗಳನ್ನು ಸುಲಭವಾಗಿ ಪರಿಶೀಲಿಸಿ.',
      steps: [
        'ಸಾಲುಗಳನ್ನು ಬಣ್ಣದ ಪಟ್ಟಿಯಿಂದ ಗುರುತಿಸಲು ಮತ್ತು ಕೆಳಗೆ Dr/Cr ಮೊತ್ತ ನೋಡಲು {shortcut:list_mark_space} ಒತ್ತಿರಿ.',
        'ಮೇಲಿನ ಟೂಲ್‌ಬಾರ್‌ನಿಂದ ಸಾರಾಂಶ/ವಿವರ ಅಥವಾ ವೌಚರ್/ಮಾಸಿಕ ನೋಟವನ್ನು ಬದಲಾಯಿಸಿ.',
        'ನಿಮ್ಮ ಆಯ್ಕೆಯ ಫೋಲ್ಡರ್‌ಗೆ Excel (.xlsx), CSV ಅಥವಾ PDF ಉಳಿಸಲು {shortcut:alt_e_export} ಒತ್ತಿರಿ.'
      ],
      reviewStatus: 'draft, owner to review'
    }
  },
  {
    id: 'help_fixed_assets',
    category: 'this_screen',
    screenIds: ['fixedassets', 'fixed_assets', 'yearendclosing', 'year_end_closing'],
    shortcutIds: ['f1_help'],
    keywords: ['fixed asset', 'depreciation', 'schedule', 'wdv', 'slm', 'year end', 'itr'],
    en: {
      title: 'Fixed Asset Schedule & Year-End Depreciation',
      summary: 'Read-only module that fetches fixed-asset ledgers from the Balance Sheet and posts year-end depreciation in one click.',
      steps: [
        'Open Gateway -> Accounts -> Fixed Assets & Depreciation to confirm the Rs 0.00 Balance Sheet reconciliation check.',
        'Map each fixed-asset ledger once to its Income-Tax block and Books class; all rates load from Statutory Master.',
        'At year end, open Year-End Closing -> Year-End Entries to review Dr/Cr lines and click Post This Entry once.'
      ],
      reviewStatus: 'verified'
    },
    hi: {
      title: 'फिक्स्ड एसेट शेड्यूल और वर्षांत मूल्यह्रास',
      summary: 'बैलेंस शीट से फिक्स्ड एसेट लेजर अपने आप लाने और एक क्लिक में वर्षांत मूल्यह्रास पोस्ट करने वाला मॉड्यूल।',
      steps: [
        'Gateway -> Accounts -> Fixed Assets & Depreciation खोलें और बैलेंस शीट मिलान ₹0.00 जांचें।',
        'प्रत्येक संपत्ति लेजर को एक बार आयकर ब्लॉक और बुक्स श्रेणी से जोड़ें; दरें Statutory Master से आती हैं।',
        'वर्षांत में Year-End Closing में Dr/Cr प्रविष्टि जांचें और एक क्लिक में पोस्ट करें।'
      ],
      reviewStatus: 'draft, owner to review'
    },
    kn: {
      title: 'ಸ್ಥಿರ ಆಸ್ತಿ ಪಟ್ಟಿ ಮತ್ತು ವರ್ಷಾಂತ್ಯದ ಸವಕಳಿ',
      summary: 'ಬ್ಯಾಲೆನ್ಸ್ ಶೀಟ್‌ನಿಂದ ಸ್ಥಿರ ಆಸ್ತಿ ಲೆಡ್ಜರ್‌ಗಳನ್ನು ಸ್ವಯಂಚಾಲಿತವಾಗಿ ತಂದು ಒಂದೇ ಕ್ಲಿಕ್‌ನಲ್ಲಿ ಸವಕಳಿ ದಾಖಲಿಸುವ ಮಾಡ್ಯೂಲ್.',
      steps: [
        'Gateway -> Accounts -> Fixed Assets & Depreciation ತೆರೆಯಿರಿ ಮತ್ತು ಬ್ಯಾಲೆನ್ಸ್ ಶೀಟ್ ಹೊಂದಾಣಿಕೆ ₹0.00 ಪರಿಶೀಲಿಸಿ.',
        'ಪ್ರತಿ ಸ್ಥಿರ ಆಸ್ತಿ ಲೆಡ್ಜರ್ ಅನ್ನು ಒಮ್ಮೆ ಆದಾಯ ತೆರಿಗೆ ಬ್ಲಾಕ್ ಮತ್ತು ಬುಕ್ಸ್ ವರ್ಗಕ್ಕೆ ಜೋಡಿಸಿ.',
        'ವರ್ಷಾಂತ್ಯದಲ್ಲಿ Year-End Closing ನಲ್ಲಿ Dr/Cr ಸಾಲುಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಒಂದೇ ಕ್ಲಿಕ್‌ನಲ್ಲಿ ಪೋಸ್ಟ್ ಮಾಡಿ.'
      ],
      reviewStatus: 'draft, owner to review'
    }
  },
  {
    id: 'help_getting_started',
    category: 'getting_started',
    screenIds: ['welcome', 'onboarding'],
    shortcutIds: ['f1_help', 'f3_company'],
    keywords: ['start', 'tour', 'practice company', 'new company', 'setup'],
    en: {
      title: 'Getting Started & Practice Company',
      summary: 'Create your company, take the skippable guided tour, or explore safely in the Practice Company.',
      steps: [
        'Use the New Company Wizard to select your entity type and financial year; your chart of accounts seeds automatically.',
        'Click Take the Tour in Help anytime for a quick walk-through, or press Esc to skip at any step.',
        'Choose Practice Company to try vouchers, ITC checks, and reports without affecting real company books.'
      ],
      reviewStatus: 'verified'
    },
    hi: {
      title: 'शुरुआत और प्रैक्टिस कंपनी',
      summary: 'अपनी कंपनी बनाएं, गाइडेड टूर लें या प्रैक्टिस कंपनी में सुरक्षित अभ्यास करें।',
      steps: [
        'New Company Wizard से अपनी संस्था का प्रकार और वित्तीय वर्ष चुनें।',
        'गाइडेड टूर के लिए Help -> Take the Tour चुनें; किसी भी चरण में Esc से बाहर निकलें।',
        'असली खातों को छुए बिना अभ्यास करने के लिए Practice Company खोलें।'
      ],
      reviewStatus: 'draft, owner to review'
    },
    kn: {
      title: 'ಪ್ರಾರಂಭ ಮತ್ತು ಅಭ್ಯಾಸ ಕಂಪನಿ (Practice Company)',
      summary: 'ನಿಮ್ಮ ಕಂಪನಿ ರಚಿಸಿ, ಮಾರ್ಗದರ್ಶಿ ಪ್ರವಾಸ ನೋಡಿ ಅಥವಾ ಅಭ್ಯಾಸ ಕಂಪನಿಯಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿ ಕಲಿಯಿರಿ.',
      steps: [
        'New Company Wizard ಮೂಲಕ ನಿಮ್ಮ ಸಂಸ್ಥೆಯ ಪ್ರಕಾರ ಮತ್ತು ಹಣಕಾಸು ವರ್ಷ ಆಯ್ಕೆಮಾಡಿ.',
        'ಯಾವುದೇ ಸಮಯದಲ್ಲಿ Help -> Take the Tour ತೆರೆಯಿರಿ; Esc ಒತ್ತಿ ಬಿಟ್ಟುಬಿಡಬಹುದು.',
        'ನಿಜವಾದ ಲೆಕ್ಕಗಳಿಗೆ ತೊಂದರೆಯಾಗದಂತೆ ಅಭ್ಯಾಸ ಮಾಡಲು Practice Company ಬಳಸಿ.'
      ],
      reviewStatus: 'draft, owner to review'
    }
  }
];
