/**
 * LekhaPro: "How Do I...?" Guides & "Fix a Problem" Error-Code Help (Part F, Section F3)
 * Multilingual (`en`, `hi`, `kn`). Zero hard-coded statutory numbers or legacy brand names.
 * Strictly < 300 lines.
 */

import type { HelpTopicEntry } from './helpTopicsRegistry';

export const HOWTO_AND_TROUBLESHOOT_TOPICS: HelpTopicEntry[] = [
  {
    id: 'howto_scan_chatbot',
    category: 'how_do_i',
    screenIds: ['scanbill', 'scan_bill', 'voiceassistant', 'voice'],
    shortcutIds: [],
    keywords: ['scan', 'ocr', 'chatbot', 'json', 'voice', 'bill', 'draft'],
    en: {
      title: 'How do I scan a bill or use an AI chatbot fallback?',
      summary: 'Import supplier invoices offline with Scan Bill, or use any online chatbot with our fixed JSON format.',
      steps: [
        'Open Scan Purchase Bill and drop a PDF or image to auto-extract supplier, HSN, and GST totals.',
        'If OCR struggles on a blurry bill, click "Scan not working? Use an AI chatbot" and copy the ready prompt.',
        'Paste the chatbot JSON reply back into LekhaPro; it validates totals, GSTIN, and FY dates and creates an unposted draft.'
      ],
      reviewStatus: 'verified'
    },
    hi: {
      title: 'बिल स्कैन कैसे करें या AI चैटबॉट का उपयोग कैसे करें?',
      summary: 'ऑफ़लाइन स्कैन से या किसी भी चैटबॉट से JSON उत्तर लेकर खरीद बिल का ड्राफ्ट बनाएं।',
      steps: [
        'Scan Purchase Bill खोलें और PDF या फोटो डालें।',
        'यदि बिल धुंधला है, तो "Use an AI chatbot" चुनें और तैयार प्रॉम्प्ट कॉपी करें।',
        'चैटबॉट का JSON उत्तर यहाँ पेस्ट करें; LekhaPro कुल राशि और GSTIN जांच कर ड्राफ्ट बना देगा।'
      ],
      reviewStatus: 'draft, owner to review'
    },
    kn: {
      title: 'ಬಿಲ್ ಸ್ಕ್ಯಾನ್ ಮಾಡುವುದು ಅಥವಾ AI ಚಾಟ್‌ಬಾಟ್ ಬಳಸುವುದು ಹೇಗೆ?',
      summary: 'ಆಫ್‌ಲೈನ್ ಸ್ಕ್ಯಾನ್ ಅಥವಾ ಯಾವುದೇ ಚಾಟ್‌ಬಾಟ್ JSON ಉತ್ತರದಿಂದ ಖರೀದಿ ಡ್ರಾಫ್ಟ್ ರಚಿಸಿ.',
      steps: [
        'Scan Purchase Bill ತೆರೆಯಿರಿ ಮತ್ತು PDF ಅಥವಾ ಚಿತ್ರವನ್ನು ಹಾಕಿ.',
        'ಬಿಲ್ ಅಸ್ಪಷ್ಟವಾಗಿದ್ದರೆ "Use an AI chatbot" ಕ್ಲಿಕ್ ಮಾಡಿ ಸಿದ್ಧ ಪ್ರಾಂಪ್ಟ್ ನಕಲಿಸಿ.',
        'ಚಾಟ್‌ಬಾಟ್ ನೀಡಿದ JSON ಉತ್ತರವನ್ನು ಇಲ್ಲಿ ಅಂಟಿಸಿ; LekhaPro ಮೊತ್ತ ಮತ್ತು GSTIN ಪರಿಶೀಲಿಸಿ ಡ್ರಾಫ್ಟ್ ರಚಿಸುತ್ತದೆ.'
      ],
      reviewStatus: 'draft, owner to review'
    }
  },
  {
    id: 'howto_reverse_voucher',
    category: 'how_do_i',
    screenIds: ['editlog', 'edit_log'],
    shortcutIds: ['alt_x_cancel'],
    keywords: ['reverse', 'cancel', 'void', 'wrong entry', 'delete', 'audit'],
    en: {
      title: 'How do I reverse or cancel a wrong voucher?',
      summary: 'Posted vouchers are never physically deleted; cancel them safely while keeping the audit trail intact.',
      steps: [
        'Open Day Book or Ledger Vouchers and select the wrong voucher.',
        'Press {shortcut:alt_x_cancel} (or click Cancel), enter the reason, and confirm.',
        'The voucher is marked Cancelled, balances update immediately, and the history remains verifiable in Change History.'
      ],
      reviewStatus: 'verified'
    },
    hi: {
      title: 'गलत वाउचर को रद्द या रिवर्स कैसे करें?',
      summary: 'पोस्ट किए गए वाउचर कभी पूरी तरह नहीं हटाए जाते; ऑडिट ट्रेल सुरक्षित रखते हुए उन्हें रद्द करें।',
      steps: [
        'Day Book या Ledger Vouchers में गलत वाउचर चुनें।',
        '{shortcut:alt_x_cancel} दबाएं, कारण लिखें और पुष्टि करें।',
        'वाउचर Cancelled चिह्नित हो जाएगा और खातों का शेष तुरंत सही हो जाएगा।'
      ],
      reviewStatus: 'draft, owner to review'
    },
    kn: {
      title: 'ತಪ್ಪಾದ ವೌಚರ್ ಅನ್ನು ರದ್ದುಗೊಳಿಸುವುದು ಹೇಗೆ?',
      summary: 'ದಾಖಲಾದ ವೌಚರ್‌ಗಳನ್ನು ಶಾಶ್ವತವಾಗಿ ಅಳಿಸಲಾಗುವುದಿಲ್ಲ; ಆಡಿಟ್ ದಾಖಲೆ ಉಳಿಸಿಕೊಂಡು ಸುರಕ್ಷಿತವಾಗಿ ರದ್ದುಗೊಳಿಸಿ.',
      steps: [
        'Day Book ಅಥವಾ Ledger Vouchers ನಲ್ಲಿ ತಪ್ಪಾದ ವೌಚರ್ ಆಯ್ಕೆಮಾಡಿ.',
        '{shortcut:alt_x_cancel} ಒತ್ತಿರಿ, ಕಾರಣವನ್ನು ನಮೂದಿಸಿ ಮತ್ತು ದೃಢೀಕರಿಸಿ.',
        'ವೌಚರ್ Cancelled ಎಂದು ಗುರುತಿಸಲ್ಪಡುತ್ತದೆ ಮತ್ತು ಶಿಲ್ಕು ತಕ್ಷಣವೇ ಸರಿಹೊಂದುತ್ತದೆ.'
      ],
      reviewStatus: 'draft, owner to review'
    }
  },
  {
    id: 'howto_gst_filing',
    category: 'how_do_i',
    screenIds: ['gsthub', 'gst_hub', 'gstsummary'],
    shortcutIds: [],
    keywords: ['gstr1', 'gstr3b', 'gstr2b', 'gst', 'file', 'return', 'hsn'],
    en: {
      title: 'How do I check and prepare GSTR-1 & GSTR-3B?',
      summary: 'Verify outward supplies, reconcile GSTR-2B credits, and export portal-ready GST JSON files.',
      steps: [
        'Open Gateway -> GST Returns and select the filing month.',
        'Review GST Health Checks and the Blocked ITC Register to clear missing HSNs or pending-CA items.',
        'Export GSTR-1 JSON using the folder picker and match GSTR-3B Table 4 against your GSTR-2B reconciliation.'
      ],
      reviewStatus: 'verified'
    },
    hi: {
      title: 'GSTR-1 और GSTR-3B कैसे तैयार करें?',
      summary: 'बिक्री विवरण जांचें, GSTR-2B मिलान करें और पोर्टल के लिए JSON फाइल निर्यात करें।',
      steps: [
        'Gateway -> GST Returns खोलें और महीना चुनें।',
        'GST Health Checks और Blocked ITC Register में सभी त्रुटियाँ ठीक करें।',
        'फ़ोल्डर पिकर से GSTR-1 JSON निर्यात करें और GSTR-3B तालिका 4 का मिलान करें।'
      ],
      reviewStatus: 'draft, owner to review'
    },
    kn: {
      title: 'GSTR-1 ಮತ್ತು GSTR-3B ಸಿದ್ಧಪಡಿಸುವುದು ಹೇಗೆ?',
      summary: 'ಮಾರಾಟದ ವಿವರ ಪರಿಶೀಲಿಸಿ, GSTR-2B ಹೊಂದಾಣಿಕೆ ಮಾಡಿ ಮತ್ತು ಪೋರ್ಟಲ್ JSON ರಫ್ತು ಮಾಡಿ.',
      steps: [
        'Gateway -> GST Returns ತೆರೆಯಿರಿ ಮತ್ತು ತಿಂಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
        'GST Health Checks ಮತ್ತು Blocked ITC Register ನಲ್ಲಿ ಬಾಕಿ ದೋಷಗಳನ್ನು ಸರಿಪಡಿಸಿ.',
        'ಫೋಲ್ಡರ್ ಪಿಕರ್ ಮೂಲಕ GSTR-1 JSON ರಫ್ತು ಮಾಡಿ ಮತ್ತು GSTR-3B ಕೋಷ್ಟಕ 4 ಪರಿಶೀಲಿಸಿ.'
      ],
      reviewStatus: 'draft, owner to review'
    }
  },
  {
    id: 'howto_backup_migration',
    category: 'how_do_i',
    screenIds: ['backuprestore', 'backup_restore', 'xmlmigration'],
    shortcutIds: ['backup_now'],
    keywords: ['backup', 'restore', 'migrate', 'legacy', 'xml', 'previous software'],
    en: {
      title: 'How do I take a backup or import from previous software?',
      summary: 'Protect your company database with daily .lekhabak backups and migrate legacy XML data safely.',
      steps: [
        'Press {shortcut:backup_now} or click the bottom Backup Safety Light to save a .lekhabak file to your chosen folder.',
        'To restore, open Backup & Restore -> Choose Backup File and test-restore into a fresh folder monthly.',
        'To migrate from previous accounting software, open Utilities -> Legacy XML Import and review totals before committing.'
      ],
      reviewStatus: 'verified'
    },
    hi: {
      title: 'बैकअप कैसे लें या पुराने सॉफ़्टवेयर से डेटा कैसे लाएं?',
      summary: 'दैनिक .lekhabak बैकअप से अपने खाते सुरक्षित रखें और पुराने सॉफ़्टवेयर का XML डेटा आयात करें।',
      steps: [
        '{shortcut:backup_now} दबाएं या नीचे Backup Light पर क्लिक करके .lekhabak फ़ाइल सहेजें।',
        'पुनर्स्थापना के लिए Backup & Restore -> Choose Backup File चुनें।',
        'पुराने सॉफ़्टवेयर से डेटा लाने के लिए Utilities -> Legacy XML Import का उपयोग करें।'
      ],
      reviewStatus: 'draft, owner to review'
    },
    kn: {
      title: 'ಬ್ಯಾಕಪ್ ತೆಗೆದುಕೊಳ್ಳುವುದು ಅಥವಾ ಹಳೆಯ ತಂತ್ರಾಂಶದಿಂದ ಡೇಟಾ ತರುವುದು ಹೇಗೆ?',
      summary: 'ದೈನಂದಿನ .lekhabak ಬ್ಯಾಕಪ್‌ನೊಂದಿಗೆ ನಿಮ್ಮ ಲೆಕ್ಕಗಳನ್ನು ಸುರಕ್ಷಿತವಾಗಿರಿಸಿ ಮತ್ತು ಹಳೆಯ XML ಡೇಟಾ ಆಮದು ಮಾಡಿ.',
      steps: [
        '{shortcut:backup_now} ಒತ್ತಿರಿ ಅಥವಾ ಕೆಳಗಿನ Backup Light ಕ್ಲಿಕ್ ಮಾಡಿ .lekhabak ಫೈಲ್ ಉಳಿಸಿ.',
        'ಮರುಸ್ಥಾಪಿಸಲು Backup & Restore -> Choose Backup File ಆಯ್ಕೆಮಾಡಿ.',
        'ಹಳೆಯ ತಂತ್ರಾಂಶದಿಂದ ಡೇಟಾ ತರಲು Utilities -> Legacy XML Import ಬಳಸಿ.'
      ],
      reviewStatus: 'draft, owner to review'
    }
  },
  {
    id: 'help_troubleshooting',
    category: 'fix_problem',
    screenIds: ['plugins', 'statutoryupdates', 'statutory_updates', 'systemcheck'],
    shortcutIds: [],
    keywords: ['error', 'fix', 'plugin', 'checksum', 'signature', 'paused', 'crash', 'support', 'rollback'],
    en: {
      title: 'Fix a Problem: Error Codes, Packs & Paused Add-ons',
      summary: 'Plain-English causes and solutions for signed update errors, paused add-ons, and screen crashes.',
      steps: [
        'CHECKSUM_MISMATCH or INVALID_SIGNATURE: Re-download the official .lekhapack file from the website; tampered files are always blocked.',
        'PLUGIN_PAUSED: Any add-on that errors 3 times pauses automatically so your books stay safe; inspect it in Add-ons -> Developer.',
        'ERR_MAIN_UNCAUGHT or Screen Fallback: Your data is safe on disk; click Go Back, or open Help -> About to create an anonymized Support File.'
      ],
      reviewStatus: 'verified'
    },
    hi: {
      title: 'समस्या समाधान: त्रुटि कोड, पैक और रुके हुए ऐड-ऑन',
      summary: 'वैधानिक अपडेट त्रुटियों, रुके हुए ऐड-ऑन और स्क्रीन क्रैश के आसान समाधान।',
      steps: [
        'CHECKSUM_MISMATCH / INVALID_SIGNATURE: वेबसाइट से आधिकारिक .lekhapack फ़ाइल दोबारा डाउनलोड करें।',
        'PLUGIN_PAUSED: तीन बार विफल होने वाला ऐड-ऑन अपने आप रुक जाता है ताकि आपका काम सुरक्षित रहे।',
        'ERR_MAIN_UNCAUGHT: आपका डेटा सुरक्षित है; Go Back दबाएं या Help -> About से Support File बनाएं।'
      ],
      reviewStatus: 'draft, owner to review'
    },
    kn: {
      title: 'ಸಮಸ್ಯೆ ಪರಿಹಾರ: ದೋಷ ಕೋಡ್‌ಗಳು, ಪ್ಯಾಕ್ ಮತ್ತು ಸ್ಥಗಿತಗೊಂಡ ಆಡ್-ಆನ್',
      summary: 'ಶಾಸನಬದ್ಧ ಪ್ಯಾಕ್ ದೋಷಗಳು, ಸ್ಥಗಿತಗೊಂಡ ಆಡ್-ಆನ್ ಮತ್ತು ಪರದೆಯ ದೋಷಗಳಿಗೆ ಸರಳ ಪರಿಹಾರಗಳು.',
      steps: [
        'CHECKSUM_MISMATCH / INVALID_SIGNATURE: ವೆಬ್‌ಸೈಟ್‌ನಿಂದ ಅಧಿಕೃತ .lekhapack ಫೈಲ್ ಅನ್ನು ಮತ್ತೆ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.',
        'PLUGIN_PAUSED: ಮೂರು ಬಾರಿ ವಿಫಲವಾದ ಆಡ್-ಆನ್ ನಿಮ್ಮ ಲೆಕ್ಕಗಳ ಸುರಕ್ಷತೆಗಾಗಿ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ನಿಲ್ಲುತ್ತದೆ.',
        'ERR_MAIN_UNCAUGHT: ನಿಮ್ಮ ಡೇಟಾ ಸುರಕ್ಷಿತವಾಗಿದೆ; Go Back ಕ್ಲಿಕ್ ಮಾಡಿ ಅಥವಾ Help -> About ನಿಂದ Support File ರಚಿಸಿ.'
      ],
      reviewStatus: 'draft, owner to review'
    }
  }
];
