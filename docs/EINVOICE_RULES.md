# Indian GST e-Invoicing Rules & Schema Reference (Form GST INV-01)

* **Verified On:** 2026-12-11
* **Official Portals:**
  * GST e-Invoice Portal (NIC / GSTN): `https://einvoice1.gst.gov.in`
  * NIC e-Invoice API & Schema Portal: `https://einv-apisandbox.nic.in`
  * CBIC GST Notifications Portal: `https://taxinformation.cbic.gov.in`

---

## 1. Mandatory Applicability & Aggregate Turnover Threshold

* **Statutory Authority:** Rule 48(4) of the CGST Rules, 2017 read with **Notification No. 13/2020-Central Tax** (dated 21-03-2020), as amended.
* **Current Threshold:** **₹5 Crore** Annual Aggregate Turnover (AATO) in **any preceding financial year from 2017-18 onwards**, effective **1 August 2023** (**Notification No. 10/2023-Central Tax**, dated 10-05-2023).
* **Historical Threshold Timeline:**
  1. `2020-10-01`: Above ₹500 Crore (Notification 13/2020-CT & 61/2020-CT)
  2. `2021-01-01`: Above ₹100 Crore (Notification 88/2020-CT)
  3. `2021-04-01`: Above ₹50 Crore (Notification 05/2021-CT)
  4. `2022-04-01`: Above ₹20 Crore (Notification 01/2022-CT)
  5. `2022-10-01`: Above ₹10 Crore (Notification 17/2022-CT)
  6. `2023-08-01`: Above ₹5 Crore (Notification 10/2023-CT)
* **PAN-Wide Test & Prospective Trigger:** AATO is computed PAN-wide across all GSTINs (Section 2(6) of CGST Act). If a taxpayer crosses ₹5 Crore for the first time during a financial year, e-invoicing becomes mandatory from **1 April of the next financial year** (Notification 70/2020-CT).
* **Future Amendments:** `UNVERIFIED` — no confirmed CBIC notification lowering the threshold below ₹5 Crore is assumed; the threshold is stored in the editable `gst_thresholds` table (`EINVOICE_TURNOVER_PAISE`).

---

## 2. Exempt Classes of Registered Persons (Irrespective of Turnover)

Under Notification No. 13/2020-Central Tax (as amended by Notification No. 61/2020-CT dated 30-07-2020 and Notification No. 23/2021-CT dated 01-06-2021) and Rule 54 of CGST Rules:
1. **Composition Taxpayers** (Section 10 — issue Bill of Supply under Rule 49).
2. **Special Economic Zone (SEZ) Units** (Notification 61/2020-CT). *Note: **SEZ Developers are NOT exempt** and must issue e-invoices if AATO > ₹5 Crore.*
3. **Insurers, Banking Companies, Financial Institutions, including NBFCs** (Rule 54(2)).
4. **Goods Transport Agencies (GTA)** supplying services in relation to transportation of goods by road in a goods carriage (Rule 54(3)).
5. **Suppliers of Passenger Transportation Services** (Rule 54(4)).
6. **Suppliers of Services by way of Admission to Exhibition of Cinematograph Films in Multiplex Screens** (Rule 54(4A)).
7. **Government Departments and Local Authorities** (Notification 23/2021-CT).
8. **OIDAR Suppliers** registered under Rule 14 of CGST Rules.

---

## 3. Covered vs. Excluded Documents & Supply Types

* **Covered Documents (under Rule 48(4)):** Tax Invoices (`DocDtls.Typ = "INV"`), Credit Notes (`DocDtls.Typ = "CRN"`, Section 34), and Debit Notes (`DocDtls.Typ = "DBN"`, Section 34).
* **Covered Supply Categories (`TranDtls.SupTyp`):** `B2B` (including B2G to registered govt deductors and Section 9(3) reverse-charge supplies by registered suppliers), `EXPWP` (Exports with payment of IGST), `EXPWOP` (Exports without payment of IGST under LUT/Bond), `SEZWP` (Supplies to SEZ with payment of IGST), `SEZWOP` (Supplies to SEZ without payment of IGST under LUT/Bond), and `DEXP` (Deemed Exports under Section 147).
* **Excluded Transactions:** B2C supplies to unregistered consumers; Nil-rated, wholly exempt, or non-GST supplies (Bill of Supply); Delivery Challans, Quotations, Proforma Invoices, commercial credit notes outside Section 34, and Import Bills of Entry.

---

## 4. Reporting Time Limit & Cancellation Rules

* **Generation Timing:** Under Rule 48(4), IRN must be obtained on the IRP before issuing the invoice. Under Rule 48(5), an invoice issued without a valid IRN where required is treated as not issued.
* **30-Day Hard Cut-Off on IRP:** Per GSTN Portal Advisory dated **5 November 2024** (effective **1 April 2025**), taxpayers with AATO **₹10 Crore and above** cannot report invoices, credit notes, or debit notes older than **30 days** from the document date on the IRP (previously applicable to AATO >= ₹100 Cr from 1 Nov 2023). *Whether a time-limit cut-off applies to AATO between ₹5 Cr and ₹10 Cr is marked `UNVERIFIED` and configurable via `EINVOICE_REPORTING_WINDOW_TURNOVER_PAISE` and `EINVOICE_REPORTING_WINDOW_DAYS`.*
* **Cancellation Window:** An IRN can be cancelled on the IRP only **within 24 hours** of generation and only in full (no partial cancellation; blocked if a linked E-Way Bill is active or verified in transit). After 24 hours, adjustments must be made via a Credit Note (`CRN`) or Debit Note (`DBN`) or in GSTR-1.

---

## 5. Form GST INV-01 JSON Schema (Version `"1.1"`) Field Rules

* **Notified Schema:** Form GST INV-01, **Version `"1.1"`** (Notification No. 60/2020-Central Tax dated 30-07-2020).
* **Canonical Reference Sample:** `docs/samples/einvoice_inv01_v1_1_sample.json`
* **Mandatory Root Objects:**
  * `Version`: `"1.1"` (String, mandatory)
  * `TranDtls`: `{ TaxSch: "GST", SupTyp: "B2B"|"SEZWP"|"SEZWOP"|"EXPWP"|"EXPWOP"|"DEXP", RegRev: "Y"|"N", EcmGstin?: string|null, IgstOnIntra?: "Y"|"N" }`
  * `DocDtls`: `{ Typ: "INV"|"CRN"|"DBN", No: string (max 16 chars, alphanumeric + `/` + `-`, cannot start with `0` or `/` or `-`), Dt: "DD/MM/YYYY" }`
  * `SellerDtls`: `{ Gstin: string(15), LglNm: string(3..100), TrdNm?: string(3..100), Addr1: string(3..100), Addr2?: string(3..100), Loc: string(3..50), Pin: number(6 digits, 100000..999999), Stcd: string(2 digits, matching GSTIN prefix), Ph?: string, Em?: string }`
  * `BuyerDtls`: `{ Gstin: string(15) | "URP" (for EXPWP/EXPWOP), LglNm: string(3..100), TrdNm?: string, Pos: string(2 digits, "96" for export), Addr1: string(3..100), Addr2?: string, Loc: string(3..50), Pin: number(6 digits, 999999 for export), Stcd: string(2 digits, "96" for export), Ph?: string, Em?: string }`
  * `ItemList`: Array (1..1000 items) of `{ SlNo: string, PrdDesc: string(3..300), IsServc: "Y"|"N", HsnCd: string(4, 6, or 8 digits; >=6 digits mandatory when AATO > ₹5 Cr under Notification 78/2020-CT), Qty: number, Unit: string(3..8 UQC), UnitPrice: number, TotAmt: number, Discount?: number, AssAmt: number, GstRt: number, IgstAmt: number, CgstAmt: number, SgstAmt: number, CesRt?: number, CesAmt?: number, CesNonAdvlAmt?: number, StateCesRt?: number, StateCesAmt?: number, OthChrg?: number, TotItemVal: number }`
  * `ValDtls`: `{ AssVal: number, CgstVal: number, SgstVal: number, IgstVal: number, CesVal?: number, StCesVal?: number, Discount?: number, OthChrg?: number, RndOffAmt?: number, TotInvVal: number, TotInvValFc?: number }`
* **Optional Conditional Blocks:** `DispDtls` (Dispatch From), `ShipDtls` (Ship To), `PayDtls`, `RefDtls` (Preceding document reference), `AddlDocDtls`, `ExpDtls` (Shipping bill & port code for exports), `EwbDtls` (Part-A E-Way Bill transport fields).

---

## 6. Bulk JSON Upload Limits on IRP Portal (`einvoice1.gst.gov.in`)

* **Verified On:** 2026-12-11
* **NIC Offline Tool / Bulk Upload Utility Limits:**
  * **Maximum File Size per Upload:** **2 MB** (`2,097,152` bytes; LekhaPro splits bulk JSON files conservatively at `EINVOICE_BULK_MAX_BYTES = 2,000,000` bytes).
  * **Maximum Invoices per JSON File:** **1,000 invoices** per bulk JSON file (`EINVOICE_BULK_MAX_INVOICES = 1000`).
  * **Status:** `UNVERIFIED` across all 6 IRP portals (NIC IRP 1/2, ClearTax, Cygnet, EY, Iris) — some portal upload screens enforce smaller batch caps (e.g. 100 or 500 invoices). Both limits are stored in the editable `gst_thresholds` table (`EINVOICE_BULK_MAX_BYTES`, `EINVOICE_BULK_MAX_INVOICES`) so you can adjust them without code changes.

---

## 7. Portal Upload Steps, Bulk Result Formats & NIC IRP Error Codes (`einvoice1.gst.gov.in`)

* **Verified On:** 2026-12-11
* **Official Portal Help:** `https://einvoice1.gst.gov.in` → *Help → User Manuals → Bulk Generation of IRN*
* **Step-by-Step Portal Upload Workflow:**
  1. Export the validated bulk JSON file from **LekhaPro → e-Invoice Center → Export Bulk JSON** (invoices move to **Waiting for portal result**).
  2. Log in to the GST e-Invoice Portal (`https://einvoice1.gst.gov.in`) using your registered IRP credentials.
  3. In the left navigation menu, open **e-Invoice → Bulk Upload** (or **Generate Bulk IRN**).
  4. Click **Choose File**, select the exported `.json` file from LekhaPro (within the 2 MB / 1,000-invoice limit), and click **Upload**.
  5. Review the portal summary count (Total Uploaded, IRN Generated, Failed/Errors) and click **Download Signed JSON** or **Export to Excel** to save the portal result file.
  6. Return to **LekhaPro → e-Invoice Center**, click **Import Portal Result**, and select the downloaded `.json`, `.xlsx`, or `.csv` result file.
  7. Accepted invoices move to **Done** (with IRN, Ack No, Ack Date, and Signed QR text locked for printing); any rejected invoices move to **Problems** with plain-English fix instructions.
* **Portal Result File Formats Supported:**
  * **JSON Response:** Array of NIC response objects (or `{ results }`, `{ data }`, `{ SuccessList, ErrorList }`) containing `Irn`, `AckNo`, `AckDt`, `SignedQRCode`, `DocDtls` (or `DocNo`/`DocDt`/`DocTyp`), `SellerGstin`, `TotInvVal`, and `ErrorDetails` (`ErrorCode`, `ErrorMessage`). When `SignedQRCode` JWT is present, LekhaPro also verifies embedded `SellerGstin`, `DocNo`, `DocDt`, `DocTyp`, `TotInvVal`, and `Irn` directly from the signed token.
  * **Excel / CSV Report (`UNVERIFIED` column variants across IRP mirrors):** Supports standard NIC columns (`Ack No`, `Ack Date`, `Doc Type`, `Doc No`, `Doc Date`, `Seller GSTIN`, `Total Value`, `IRN`, `Signed QR Code`, `Status`, `Error Code`, `Error Message`).
* **Common Official NIC IRP Error Codes:**
  * `2150`: Duplicate IRN — document already registered on IRP (fetch existing IRN from portal MIS reports instead of renumbering).
  * `2172` / `2262`: Intra-state supply cannot charge IGST (use CGST + SGST unless `IgstOnIntra = Y`).
  * `2174`: Inter-state supply cannot charge CGST/SGST (use IGST).
  * `2176`: Invalid HSN/SAC code as per GST master.
  * `2177`: Invalid Unit Quantity Code (UQC) — must match portal UQC master (`NOS`, `KGS`, `PCS`, etc.).
  * `2182` / `2189` / `2193` / `2194`: Taxable value, item total, or grand invoice value arithmetic mismatch.
  * `2211`: Supplier GSTIN and Recipient GSTIN cannot be identical.
  * `2212`: Recipient GSTIN cannot be `URP` for `B2B` supply.
  * `2230`: IRN cannot be cancelled while an active E-Way Bill exists (cancel E-Way Bill first).
  * `2240`: Invalid GST rate slab for the specified HSN/SAC.
  * `2242` / `2265` / `2272`: Recipient or Ship-To PIN code / State code mismatch or invalid (`999999` allowed only for exports).
  * `2278`: IRN was already generated and cancelled for this document number (cannot reuse cancelled number).
  * `2283`: Document exceeds the 30-day IRP reporting cut-off window for AATO >= ₹10 Crore.
  * `2284` / `2293`: Document date before 01-Oct-2020 or invalid `DD/MM/YYYY` date format.
  * `2288` / `3028` / `3029`: Recipient GSTIN invalid, inactive/cancelled, or not synced in IRP master (use *Search → Tax Payer / GSTIN → Update* on IRP).
