/**
 * LekhaPro: Phase 10A — Help Topics for Hubs, E-Invoice Center, E-Way Bill Center,
 * Change View (Ctrl+H), and Party-Item & Stock Movement Analyses (EN / HI / KN).
 * GST rule references and dates follow docs/EINVOICE_RULES.md and docs/EWAY_RULES.md (verified 2026-12-11).
 * Rule: Strictly <= 300 lines.
 */

import type { HelpTopicEntry } from './helpTopicsRegistry';

export const PHASE10A_HELP_TOPICS: HelpTopicEntry[] = [
  {
    id: 'help_hubs_navigation',
    category: 'getting_started',
    screenIds: ['saleshub', 'purchasehub', 'stockhub', 'accountshub', 'taxhub', 'datahub'],
    shortcutIds: ['goto_search'],
    keywords: ['hub', 'sidebar', 'sales hub', 'purchase hub', 'stock hub', 'accounts hub', 'tax hub'],
    en: {
      title: 'Using the Six Workspace Hubs',
      summary: 'What: Six grouped hubs keep the sidebar clean. When: Use them for daily billing, stock, accounts, GST, and backups. How: Pick a hub on the left, then pick a section inside it.',
      steps: [
        'Choose Sales, Purchase, Stock, Accounts, Tax and Compliance, or Data and Settings from the sidebar.',
        'LekhaPro remembers the last section you used in each hub inside your company SQLite database.',
        'Use {shortcut:goto_search} (Go To) at any time to jump directly to any report or center.'
      ]
    },
    hi: {
      title: 'छह वर्कस्पेस हब का उपयोग कैसे करें',
      summary: 'क्या: छह समूहित हब साइडबार को साफ रखते हैं। कब: रोज़ाना बिलिंग, स्टॉक, खाते, जीएसटी और बैकअप के लिए। कैसे: बाईं ओर हब चुनें और अंदर से सेक्शन खोलें।',
      steps: [
        'साइडबार से सेल्स, परचेज़, स्टॉक, अकाउंट्स, टैक्स और डेटा हब चुनें।',
        'लेखप्रो हर हब में आपका पिछला सेक्शन कंपनी डेटाबेस में याद रखता है।',
        'किसी भी रिपोर्ट या सेंटर पर तुरंत जाने के लिए {shortcut:goto_search} दबाएँ।'
      ]
    },
    kn: {
      title: 'ಆರು ವರ್ಕ್‌ಸ್ಪೇಸ್ ಹಬ್‌ಗಳನ್ನು ಬಳಸುವುದು ಹೇಗೆ',
      summary: 'ಏನು: ಆರು ಹಬ್‌ಗಳು ಸೈಡ್‌ಬಾರ್ ಅನ್ನು ಸರಳವಾಗಿಡುತ್ತವೆ. ಯಾವಾಗ: ದೈನಂದಿನ ಬಿಲ್ಲಿಂಗ್, ಸ್ಟಾಕ್, ಖಾತೆಗಳು, ಜಿಎಸ್‌ಟಿ ಮತ್ತು ಬ್ಯಾಕಪ್‌ಗಾಗಿ. ಹೇಗೆ: ಎಡಭಾಗದಲ್ಲಿ ಹಬ್ ಆಯ್ಕೆ ಮಾಡಿ ಮತ್ತು ಒಳಗಿನ ವಿಭಾಗ ತೆರೆಯಿರಿ.',
      steps: [
        'ಸೈಡ್‌ಬಾರ್‌ನಿಂದ ಸೇಲ್ಸ್, ಪರ್ಚೇಸ್, ಸ್ಟಾಕ್, ಅಕೌಂಟ್ಸ್, ಟ್ಯಾಕ್ಸ್ ಅಥವಾ ಡೇಟಾ ಹಬ್ ಆಯ್ಕೆ ಮಾಡಿ.',
        'ಪ್ರತಿ ಹಬ್‌ನಲ್ಲಿ ನೀವು ಕೊನೆಯದಾಗಿ ತೆರೆದ ವಿಭಾಗವನ್ನು ಲೇಖಾಪ್ರೋ ನೆನಪಿಟ್ಟುಕೊಳ್ಳುತ್ತದೆ.',
        'ಯಾವುದೇ ವರದಿ ಅಥವಾ ಸೆಂಟರ್‌ಗೆ ತಕ್ಷಣ ಹೋಗಲು {shortcut:goto_search} ಒತ್ತಿರಿ.'
      ]
    }
  },
  {
    id: 'help_einvoice_center',
    category: 'how_do_i',
    screenIds: ['einvoicecenter'],
    shortcutIds: ['alt_n_einvoice_center'],
    keywords: ['einvoice', 'e-invoice', 'irn', 'irp', 'ack no', 'suptyp', 'inv-01', 'qr'],
    en: {
      title: 'E-Invoice Center (Form GST INV-01 v1.1)',
      summary: 'What: Offline preparation, bulk JSON export, and result import for GST e-Invoicing (verified 2026-12-11, Rule 48(4): ₹5 crore AATO threshold; B2B, SEZ, Export & Credit/Debit Notes).',
      steps: [
        'Press {shortcut:alt_n_einvoice_center} or open Tax and Compliance Hub → e-Invoice Center.',
        'Fix any red Missing details items using the Fix button (6-digit PIN, GSTIN, HSN, address).',
        'Select Ready invoices under To upload and click Bulk Export JSON to generate validated INV-01 v1.1 files.',
        'Upload the JSON on the NIC IRP portal, then click Import Portal Result to store IRN, Ack No, Ack Date, and Signed QR.',
        'Once IRN is saved, key fields lock automatically; use a linked Credit Note or cancel within 24 hours if needed.'
      ]
    },
    hi: {
      title: 'ई-इनवॉइस सेंटर (Form GST INV-01 v1.1)',
      summary: 'क्या: जीएसटी ई-इनवॉइस की ऑफ़लाइन तैयारी, बल्क JSON एक्सपोर्ट और पोर्टल रिज़ल्ट इम्पोर्ट (सत्यापित 2026-12-11, नियम 48(4): ₹5 करोड़ टर्नओवर सीमा)।',
      steps: [
        '{shortcut:alt_n_einvoice_center} दबाएँ या टैक्स हब → ई-इनवॉइस सेंटर खोलें।',
        'किसी भी अधूरे विवरण (पिन कोड, GSTIN, HSN) को Fix बटन से सुधारें।',
        'To upload में Ready बिल चुनें और Bulk Export JSON से सत्यापित फ़ाइल डाउनलोड करें।',
        'NIC IRP पोर्टल पर अपलोड करने के बाद Import Portal Result से IRN, Ack No और Signed QR सेव करें।'
      ]
    },
    kn: {
      title: 'ಇ-ಇನ್‌ವಾಯ್ಸ್ ಸೆಂಟರ್ (Form GST INV-01 v1.1)',
      summary: 'ಏನು: ಜಿಎಸ್‌ಟಿ ಇ-ಇನ್‌ವಾಯ್ಸ್‌ನ ಆಫ್‌ಲೈನ್ ತಯಾರಿ, ಬಲ್ಕ್ JSON ಎಕ್ಸ್‌ಪೋರ್ಟ್ ಮತ್ತು ಪೋರ್ಟಲ್ ಫಲಿತಾಂಶ ಇಂಪೋರ್ಟ್ (ಪರಿಶೀಲಿಸಿದ ದಿನಾಂಕ 2026-12-11, ನಿಯಮ 48(4): ₹5 ಕೋಟಿ ಮಿತಿ).',
      steps: [
        '{shortcut:alt_n_einvoice_center} ಒತ್ತಿರಿ ಅಥವಾ ಟ್ಯಾಕ್ಸ್ ಹಬ್ → ಇ-ಇನ್‌ವಾಯ್ಸ್ ಸೆಂಟರ್ ತೆರೆಯಿರಿ.',
        'ಕೊರತೆಯಿರುವ ವಿವರಗಳನ್ನು (6-ಅಂಕಿಯ ಪಿನ್, GSTIN, HSN) Fix ಬಟನ್ ಮೂಲಕ ಸರಿಪಡಿಸಿ.',
        'To upload ವಿಭಾಗದಲ್ಲಿ Ready ಬಿಲ್‌ಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡಿ Bulk Export JSON ಕ್ಲಿಕ್ ಮಾಡಿ.',
        'NIC IRP ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ನಂತರ Import Portal Result ಮೂಲಕ IRN ಮತ್ತು Signed QR ಉಳಿಸಿ.'
      ]
    }
  },
  {
    id: 'help_eway_center',
    category: 'how_do_i',
    screenIds: ['ewaycenter'],
    shortcutIds: ['alt_w_eway_center'],
    keywords: ['eway', 'e-way', 'part-a', 'part-b', 'vehicle', 'distance', 'expiry', 'rule 138'],
    en: {
      title: 'E-Way Bill Center (Rule 138 & Part-A / Part-B)',
      summary: 'What: Prepare NIC EWB-01 Part-A JSON, import portal results, update Part-B vehicles, and track IST expiry (verified 2026-12-11: ₹50,000 inter-state, editable per-state intra-state limits; 200 km/day normal, 20 km/day ODC).',
      steps: [
        'Press {shortcut:alt_w_eway_center} or open Tax and Compliance Hub → E-Way Bill Center.',
        'Enter exact transport distance (km — never auto-guessed), mode, and Vehicle No or Transporter ID on the voucher.',
        'Select Ready documents in To generate and click Bulk Export JSON (validated before download).',
        'Use Import Portal Result to store the 12-digit EWB No and IST validity, or use Part-B Vehicle when a vehicle changes.'
      ]
    },
    hi: {
      title: 'ई-वे बिल सेंटर (नियम 138 व Part-A / Part-B)',
      summary: 'क्या: NIC EWB-01 Part-A JSON बनाना, पोर्टल परिणाम इम्पोर्ट करना, Part-B वाहन अपडेट और IST वैधता ट्रैकिंग (सत्यापित 2026-12-11: अंतर-राज्य ₹50,000; 200 किमी/दिन सामान्य, 20 किमी/दिन ODC)।',
      steps: [
        '{shortcut:alt_w_eway_center} दबाएँ या टैक्स हब → ई-वे बिल सेंटर खोलें।',
        'वाउचर पर सही दूरी (किमी), परिवहन मोड और वाहन नंबर या ट्रांसपोर्टर आईडी भरें।',
        'To generate में Ready दस्तावेज़ चुनें और Bulk Export JSON डाउनलोड करें।',
        'Import Portal Result से 12-अंकीय EWB नंबर और वैधता सेव करें या वाहन बदलने पर Part-B Vehicle उपयोग करें।'
      ]
    },
    kn: {
      title: 'ಇ-ವೇ ಬಿಲ್ ಸೆಂಟರ್ (ನಿಯಮ 138 ಮತ್ತು Part-A / Part-B)',
      summary: 'ಏನು: NIC EWB-01 Part-A JSON ತಯಾರಿ, ಪೋರ್ಟಲ್ ಫಲಿತಾಂಶ ಇಂಪೋರ್ಟ್, Part-B ವಾಹನ ನವೀಕರಣ ಮತ್ತು IST ಅವಧಿ ಟ್ರ್ಯಾಕಿಂಗ್ (ಪರಿಶೀಲಿಸಿದ ದಿನಾಂಕ 2026-12-11: ಅಂತರ-ರಾಜ್ಯ ₹50,000; ದಿನಕ್ಕೆ 200 ಕಿಮೀ ಸಾಮಾನ್ಯ).',
      steps: [
        '{shortcut:alt_w_eway_center} ಒತ್ತಿರಿ ಅಥವಾ ಟ್ಯಾಕ್ಸ್ ಹಬ್ → ಇ-ವೇ ಬಿಲ್ ಸೆಂಟರ್ ತೆರೆಯಿರಿ.',
        'ವೋಚರ್‌ನಲ್ಲಿ ನಿಖರವಾದ ದೂರ (ಕಿಮೀ), ಸಾರಿಗೆ ವಿಧಾನ ಮತ್ತು ವಾಹನ ಸಂಖ್ಯೆ ಅಥವಾ ಟ್ರಾನ್ಸ್‌ಪೋರ್ಟರ್ ಐಡಿ ನಮೂದಿಸಿ.',
        'To generate ಪಟ್ಟಿಯಲ್ಲಿ Ready ದಾಖಲೆಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡಿ Bulk Export JSON ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.',
        'Import Portal Result ಮೂಲಕ 12-ಅಂಕಿಯ EWB ಸಂಖ್ಯೆ ಉಳಿಸಿ ಅಥವಾ ವಾಹನ ಬದಲಾದಾಗ Part-B Vehicle ಬಳಸಿ.'
      ]
    }
  },
  {
    id: 'help_change_view_periods',
    category: 'how_do_i',
    screenIds: ['ledgermonthlysummary', 'ledgerstatement', 'gstsummary'],
    shortcutIds: ['report_change_view'],
    keywords: ['change view', 'ctrl+h', 'daily', 'weekly', 'monthly', 'quarterly', 'chart', 'period'],
    en: {
      title: 'Change View & Clickable Period Charts',
      summary: 'What: Switch any period report between Daily, Weekly, Fortnightly, Monthly, Quarterly, Half-Yearly, and Yearly views, filter by voucher type, and drill down from bars or rows.',
      steps: [
        'Press {shortcut:report_change_view} (or click Change View) on Ledger Monthly Summary, Stock Item Period Summary, Sales/Purchase Registers, or GST Ledgers.',
        'Your chosen period view and voucher filter are saved per report in SQLite settings.',
        'Click any chart bar (or use Left/Right arrows and press Enter) to open the underlying vouchers, or click Export Excel for matching totals.'
      ]
    },
    hi: {
      title: 'चेंज व्यू और क्लिकेबल पीरियड चार्ट',
      summary: 'क्या: किसी भी रिपोर्ट को दैनिक, साप्ताहिक, पाक्षिक, मासिक, तिमाही, छमाही और वार्षिक व्यू में बदलें और बार या रो से वाउचर खोलें।',
      steps: [
        'रिपोर्ट में {shortcut:report_change_view} दबाएँ या Change View पर क्लिक करें।',
        'आपका चुना गया व्यू और वाउचर फ़िल्टर कंपनी डेटाबेस में सेव हो जाता है।',
        'चार्ट बार पर क्लिक करें या तीर कुंजी व Enter दबाकर सीधे वाउचर देखें।'
      ]
    },
    kn: {
      title: 'ಚೇಂಜ್ ವ್ಯೂ ಮತ್ತು ಕ್ಲಿಕ್ ಮಾಡಬಹುದಾದ ಅವಧಿ ಚಾರ್ಟ್',
      summary: 'ಏನು: ವರದಿಗಳನ್ನು ದೈನಂದಿನ, ಸಾಪ್ತಾಹಿಕ, ಪಾಕ್ಷಿಕ, ಮಾಸಿಕ, ತ್ರೈಮಾಸಿಕ, ಅರ್ಧವಾರ್ಷಿಕ ಮತ್ತು ವಾರ್ಷಿಕ ನೋಟಗಳಿಗೆ ಬದಲಾಯಿಸಿ ಮತ್ತು ಬಾರ್‌ಗಳಿಂದ ವೋಚರ್ ತೆರೆಯಿರಿ.',
      steps: [
        'ವರದಿಯಲ್ಲಿ {shortcut:report_change_view} ಒತ್ತಿರಿ ಅಥವಾ Change View ಕ್ಲಿಕ್ ಮಾಡಿ.',
        'ನಿಮ್ಮ ಆಯ್ಕೆ ಪ್ರತಿ ವರದಿಗೂ ಡೇಟಾಬೇಸ್‌ನಲ್ಲಿ ಉಳಿಯುತ್ತದೆ.',
        'ಚಾರ್ಟ್ ಬಾರ್ ಕ್ಲಿಕ್ ಮಾಡಿ ಅಥವಾ ಬಾಣದ ಕೀಗಳು ಮತ್ತು Enter ಒತ್ತಿ ಮೂಲ ವೋಚರ್‌ಗಳನ್ನು ತೆರೆಯಿರಿ.'
      ]
    }
  },
  {
    id: 'help_analyses_margin_movement',
    category: 'how_do_i',
    screenIds: ['partyitemanalysis', 'movementanalysis'],
    shortcutIds: ['alt_y_party_item_analysis', 'alt_shift_m_movement_analysis', 'report_change_view'],
    keywords: ['party-item', 'margin', 'effective rate', 'movement analysis', 'transfer', 'godown', 'negative stock'],
    en: {
      title: 'Party-Item Margin & Stock Movement Analyses',
      summary: 'What: Compare purchase vs sales effective rates, returns, and item margins per party or group, and track stock movement & godown/branch transfers.',
      steps: [
        'Press {shortcut:alt_y_party_item_analysis} (or click Analyse on a Ledger) for Party-Item Analysis with effective rates, returns, last purchase vs current sales rate, and margin.',
        'Press {shortcut:alt_shift_m_movement_analysis} (or open Stock Hub → Movement Analysis) for group, category, item, ledger, and godown/branch transfer analysis.',
        'Click any Stock Group to drill into Items and then into Vouchers; toggle Alternate Units or click Export Excel for matching totals.'
      ]
    },
    hi: {
      title: 'पार्टी-आइटम मार्जिन व स्टॉक मूवमेंट विश्लेषण',
      summary: 'क्या: प्रति पार्टी या ग्रुप खरीद-बिक्री प्रभावी दर, रिटर्न और मार्जिन देखें, तथा स्टॉक मूवमेंट और गोदाम ट्रांसफ़र ट्रैक करें।',
      steps: [
        'पार्टी-आइटम मार्जिन विश्लेषण के लिए {shortcut:alt_y_party_item_analysis} दबाएँ या लेज़र में Analyse चुनें।',
        'स्टॉक मूवमेंट व गोदाम ट्रांसफ़र विश्लेषण के लिए {shortcut:alt_shift_m_movement_analysis} दबाएँ या स्टॉक हब खोलें।',
        'ग्रुप से आइटम और वाउचर तक ड्रिल-डाउन करें तथा मैचिंग एक्सेल एक्सपोर्ट डाउनलोड करें।'
      ]
    },
    kn: {
      title: 'ಪಾರ್ಟಿ-ಐಟಂ ಮಾರ್ಜಿನ್ ಮತ್ತು ಸ್ಟಾಕ್ ಚಲನೆ ವಿಶ್ಲೇಷಣೆ',
      summary: 'ಏನು: ಪ್ರತಿ ಪಾರ್ಟಿ ಅಥವಾ ಗುಂಪಿನ ಖರೀದಿ-ಮಾರಾಟ ಪರಿಣಾಮಕಾರಿ ದರ, ರಿಟರ್ನ್ಸ್ ಮತ್ತು ಮಾರ್ಜಿನ್ ನೋಡಿ, ಹಾಗೂ ಸ್ಟಾಕ್ ಚಲನೆ ಮತ್ತು ಗೋದಾಮು ವರ್ಗಾವಣೆಗಳನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ.',
      steps: [
        'ಪಾರ್ಟಿ-ಐಟಂ ಮಾರ್ಜಿನ್ ವಿಶ್ಲೇಷಣೆಗೆ {shortcut:alt_y_party_item_analysis} ಒತ್ತಿರಿ ಅಥವಾ ಲೆಡ್ಜರ್‌ನಲ್ಲಿ Analyse ಕ್ಲಿಕ್ ಮಾಡಿ.',
        'ಸ್ಟಾಕ್ ಚಲನೆ ಮತ್ತು ಗೋದಾಮು ವರ್ಗಾವಣೆ ವಿಶ್ಲೇಷಣೆಗೆ {shortcut:alt_shift_m_movement_analysis} ಒತ್ತಿರಿ.',
        'ಗುಂಪಿನಿಂದ ಐಟಂ ಮತ್ತು ವೋಚರ್‌ಗಳಿಗೆ ಡ್ರಿಲ್-ಡೌನ್ ಮಾಡಿ ಮತ್ತು ಎಕ್ಸೆಲ್ ಎಕ್ಸ್‌ಪೋರ್ಟ್ ಪಡೆಯಿರಿ.'
      ]
    }
  }
];
