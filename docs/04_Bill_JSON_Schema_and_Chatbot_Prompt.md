# Part C: "Scan with Any AI Chatbot" — LekhaPro Bill JSON Schema & Prompts

## 1. Purpose & Flow
When the built-in offline OCR scan struggles with a crumpled, handwritten, or complex invoice, the user clicks **"Scan not working? Use an AI chatbot"** (available in Scan Bill, the sidebar under Scan Bill, Voice help, and `shortcutMap.ts`).

1. **Copy Prompt:** LekhaPro copies a short, deterministic prompt generated directly from `src/shared/billJsonSchema.ts` (so the prompt and parser never drift).
2. **Privacy Warning (Default Safe):** Before copying, a calm banner warns: *"You are about to share this bill image/PDF with an external online chatbot. By default, LekhaPro sends zero company balances, ledger names, or GSTINs."* An optional unchecked box (`includePartyNames`) lets the user append party names for better matching.
3. **Paste & Upload Reply:** The user pastes the chatbot's reply (or uploads a `.json`/`.txt` file) into LekhaPro.
4. **Untrusted Input Guard & Validation:** `scan-engine/src/adapters/chatbotBillParser.ts` enforces a `512 KB` size ceiling, strips surrounding conversational prose or Markdown fences, repairs smart quotes, trailing commas, and Indian comma-formatted numbers (`"1,234.50"`), converts decimal strings to **integer paise** and **`qty_milli`**, and runs GSTIN checksum, HSN length, FY date, CGST/SGST vs IGST, and arithmetic checks.
5. **Draft Only:** Creates an unposted **Draft Voucher** in the Drafts inbox with the original bill and raw chatbot JSON attached for audit. Nothing posts until the accountant reviews and confirms.

---

## 2. `LekhaPro Bill JSON` Schema (`schemaVersion: "1.0"`)

```json
{
  "schemaVersion": "1.0",
  "billType": "purchase",
  "supplier": {
    "name": "Sample Supplier A",
    "gstin": "27ABCDE1234F1Z0",
    "address": "Plot 12, MIDC Industrial Area, Pune, Maharashtra",
    "stateCode": "27"
  },
  "buyer": {
    "name": "Demo Traders Private Limited",
    "gstin": "29ABCDE1234F1ZW",
    "stateCode": "29"
  },
  "invoiceNumber": "PUR-0001",
  "invoiceDate": "2026-05-14",
  "placeOfSupplyStateCode": "29",
  "reverseCharge": false,
  "currency": "INR",
  "lines": [
    {
      "lineNo": 1,
      "description": "Industrial Steel Angle 50x50x6mm",
      "hsnSac": "7216",
      "quantity": "10.000",
      "unit": "PCS",
      "rate": "1000.00",
      "discount": "1000.00",
      "taxableValue": "9000.00",
      "gstRatePercent": "18",
      "cgst": "0.00",
      "sgst": "0.00",
      "igst": "1620.00",
      "cess": "0.00"
    }
  ],
  "additionalCharges": [
    { "label": "Freight & Forwarding", "amount": "500.00", "gstRatePercent": "18" }
  ],
  "roundOff": "0.00",
  "grandTotal": "11210.00",
  "amountInWords": "Rupees Eleven Thousand Two Hundred Ten Only",
  "paymentMode": "Credit",
  "notes": "E-Way Bill attached",
  "confidence": {
    "supplierName": 0.98,
    "invoiceNumber": 0.99,
    "invoiceDate": 0.97,
    "grandTotal": 0.99
  }
}
```

---

## 3. Copy-Ready Chatbot Prompts (Generated from Schema)

### 3.1 English Prompt
```text
Extract all invoice details from the attached bill and reply with ONLY valid JSON matching this exact structure (no markdown, no explanation, no extra text).
Rules:
1. If any field is unclear or missing on the bill, set it to null. Never guess and never invent a GSTIN or HSN.
2. Format all dates as YYYY-MM-DD.
3. Write all money amounts and quantities as plain decimal strings without currency symbols or commas (e.g. "1250.50").
4. billType must be one of: "purchase", "sales", "expense", "credit_note", "debit_note".

JSON template:
{"schemaVersion":"1.0","billType":"purchase","supplier":{"name":null,"gstin":null,"address":null,"stateCode":null},"buyer":{"name":null,"gstin":null,"stateCode":null},"invoiceNumber":null,"invoiceDate":null,"placeOfSupplyStateCode":null,"reverseCharge":false,"currency":"INR","lines":[{"lineNo":1,"description":null,"hsnSac":null,"quantity":null,"unit":null,"rate":null,"discount":"0.00","taxableValue":null,"gstRatePercent":null,"cgst":"0.00","sgst":"0.00","igst":"0.00","cess":"0.00"}],"additionalCharges":[],"roundOff":"0.00","grandTotal":null,"amountInWords":null,"paymentMode":null,"notes":null,"confidence":{"supplierName":0.9,"invoiceNumber":0.9,"invoiceDate":0.9,"grandTotal":0.9}}
```

### 3.2 Hindi Prompt (`hi` — *"draft, owner to review"*)
```text
संलग्न बिल (इनवॉइस) से सभी विवरण निकालें और केवल नीचे दिए गए सटीक JSON प्रारूप में उत्तर दें (कोई अतिरिक्त वाक्य या व्याख्या न लिखें)।
नियम:
1. यदि कोई जानकारी बिल पर स्पष्ट नहीं है या नहीं लिखी है, तो उसका मान null रखें। कभी भी अनुमान न लगाएं और नकली GSTIN या HSN न बनाएं।
2. सभी तिथियां YYYY-MM-DD प्रारूप में लिखें।
3. सभी राशियाँ और मात्रा बिना ₹ चिह्न या कॉमा के साधारण दशमलव स्ट्रिंग में लिखें (जैसे "1250.50")।
4. billType इनमें से एक होना चाहिए: "purchase", "sales", "expense", "credit_note", "debit_note"।

JSON टेम्पलेट:
{"schemaVersion":"1.0","billType":"purchase","supplier":{"name":null,"gstin":null,"address":null,"stateCode":null},"buyer":{"name":null,"gstin":null,"stateCode":null},"invoiceNumber":null,"invoiceDate":null,"placeOfSupplyStateCode":null,"reverseCharge":false,"currency":"INR","lines":[{"lineNo":1,"description":null,"hsnSac":null,"quantity":null,"unit":null,"rate":null,"discount":"0.00","taxableValue":null,"gstRatePercent":null,"cgst":"0.00","sgst":"0.00","igst":"0.00","cess":"0.00"}],"additionalCharges":[],"roundOff":"0.00","grandTotal":null,"amountInWords":null,"paymentMode":null,"notes":null,"confidence":{"supplierName":0.9,"invoiceNumber":0.9,"invoiceDate":0.9,"grandTotal":0.9}}
```
