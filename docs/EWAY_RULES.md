# Indian GST E-Way Bill Rules & Bulk Schema Reference (Rule 138, CGST Rules 2017)

* **Verified On:** 2026-12-11
* **Official Portals:**
  * GST E-Way Bill Portal (NIC): `https://ewaybillgst.gov.in`
  * CBIC GST Notifications Portal: `https://taxinformation.cbic.gov.in`

---

## 1. Consignment Value Thresholds (Inter-State vs. Per-State Intra-State)

* **Statutory Authority:** Rule 138(1) of the CGST Rules, 2017 (consignment value includes GST and excludes exempt supply value when determining e-way bill requirement).
* **Inter-State Movement:** Mandatory whenever consignment value exceeds **₹50,000** (`EWAY_INTERSTATE_PAISE = 5,000,000` paise), subject to Rule 138 exceptions.
* **Intra-State Movement:** Default **₹1,00,000** (`EWAY_INTRASTATE_PAISE = 10,000,000` paise) in major states, with state-specific notified overrides stored as dated rules in `gst_thresholds` (`EWAY_INTRASTATE_STATE_<CODE>_PAISE`):
  * Karnataka (`29`): ₹1,00,000 (`10,000,000` paise)
  * Maharashtra (`27`): ₹1,00,000 (`10,000,000` paise)
  * Tamil Nadu (`33`): ₹1,00,000 (`10,000,000` paise)
  * Andhra Pradesh (`37`) / Telangana (`36`): ₹50,000 (`5,000,000` paise)
  * Bihar (`10`) / Jharkhand (`20`) / Odisha (`21`) / West Bengal (`19`) / Rajasthan (`08`) / Uttar Pradesh (`09`) / Gujarat (`24`) / Kerala (`32`) / Haryana (`06`) / Punjab (`03`) / Madhya Pradesh (`23`): ₹1,00,000 (`10,000,000` paise)
  * *Note:* Per-state intra-state limits across all states/UTs are marked `UNVERIFIED` pending live portal notification lookup and are editable in SQLite `gst_thresholds`.

---

## 2. Exempt Goods & Non-E-Way Cases (Rule 138(14) & Rule 138)

* **Exempt Goods (Annexure to Rule 138(14)):** Fresh milk, fresh fruits/vegetables, curd, unbranded natural honey, khadi/handloom goods, raw silk, postal bag/mail, currency, jewellery/precious stones (under CGST notification), LPG for household supply, kerosene PDS.
* **Excluded / Non-E-Way Movements:**
  * Transport by **non-motorised** conveyance (handcart, cycle, animal cart).
  * Movement from customs port/airport/LCS to ICD/CFS for customs clearance, or movement under customs supervision/bond.
  * Empty cargo containers being returned.
  * Movement within port area / notified security areas.
  * Cancelled vouchers (never eligible for e-way bill generation).

---

## 3. Validity Period, Extension & Bulk JSON Schema

* **Validity:**
  * Normal / Over-Dimensional Cargo (`cargoType = 'normal'`): **1 day** up to **200 km**, plus **1 additional day** for every additional **200 km** (or part thereof).
  * Over-Dimensional Cargo / Multimodal with at least one leg by ship (`cargoType = 'odc'`): **1 day** up to **20 km**, plus **1 additional day** for every additional **20 km** (or part thereof).
* **Extension:** Allowed within **8 hours before** expiry and **8 hours after** expiry (when goods are in transit / detained), with reason and updated distance/location (`UNVERIFIED` for any recent portal patch).
* **Bulk JSON Schema:** Form `EWB-01` bulk upload JSON (`billLists: [...]`) with `userGstin`, `supplyType` (`O`/`I`), `subSupplyType`, `docType`, `docNo`, `docDate` (`DD/MM/YYYY`), `fromGstin`, `fromTrdName`, `fromStateCode`, `toGstin`, `toTrdName`, `toStateCode`, tax/value fields, and `itemList`.


---

## 4. Phase 7A-2: NIC Form EWB-01 Part-A & Transport Schema Rules

* **Version Header:** `version: "1.0.1118"` with `billLists: [ ... ]` (`UNVERIFIED` — standard NIC EWB-01 bulk upload format used because no user portal sample was attached in Phase 7A-2).
* **Mandatory Part-A & Transport Fields:**
  * `userGstin`, `supplyType` (`O`/`I`), `subSupplyType` (`1`–`12`), `docType` (`INV`/`BIL`/`BOE`/`CHL`/`CNT`/`OTH`), `docNo` (`1–16` chars), `docDate` (`DD/MM/YYYY` in IST `Asia/Kolkata`).
  * `fromGstin`, `fromTrdName`, `fromAddr1`, `fromPlace`, `fromPincode` (6-digit), `fromStateCode`, `actFromStateCode`.
  * `toGstin` (or `URP`), `toTrdName`, `toAddr1`, `toPlace`, `toPincode` (6-digit or `999999` for export), `toStateCode`, `actToStateCode`, `transactionType` (`1`–`4`).
  * `transMode` (`1`=Road, `2`=Rail, `3`=Air, `4`=Ship), `transDistance` (explicit integer `1–4000` km typed by user — **no silent default**), `transporterId` (15-char GSTIN or `88`-series TRANSIN), `vehicleNo` (Indian RTO / BH / TR format), `vehicleType` (`R`/`O`), `transDocNo`, `transDocDate` (`DD/MM/YYYY`).
* **E-Invoice Link (`EwbDtls`):** When a voucher has saved transport details with a valid explicit distance, `einvoiceDbLoader.ts` automatically populates `EwbDtls` inside Form GST INV-01 v1.1 so the user enters transport details only once.


---

## 5. Phase 7B-1: Portal Result Import & Part-B Vehicle Update Schema

* **Portal Result Import (`UNVERIFIED` live sample):** Supports NIC E-Way Bill JSON, CSV, and Excel (`.xlsx`) downloads containing `docNo`, `docDate`, `userGstin`, `ewayBillNo` (12 digits), `ewayBillDate`, `validUpto`, and error codes/messages. Exact portal column headers may vary by NIC tool version and are marked `UNVERIFIED` pending a live portal export sample.
* **Part-B Vehicle Update JSON (`UNVERIFIED` live sample):** Uses standard NIC Part-B fields (`ewbNo`, `vehicleNo`, `fromPlace`, `fromState`, `reasonCode`: `1`=Break Down, `2`=Transshipment, `3`=Others, `4`=First Time, `reasonRem`, `transMode`, `vehicleType`, `transDocNo`, `transDocDate` in `DD/MM/YYYY`).


---

## 6. Phase 7B-2: IST Expiry Tracker & Unconfirmed Features Status

* **IST Validity Computation (Rule 138(10)):** Calculated in `Asia/Kolkata` (`UTC+05:30`) using configurable `EWAY_VALIDITY_NORMAL_KM_PER_DAY` (`200`) and `EWAY_VALIDITY_ODC_KM_PER_DAY` (`20`). Expiry falls at `23:59:59+05:30` after `ceil(distanceKm / kmPerDay)` days from the IST calendar date of generation.
* **Extension Request JSON (`NOT BUILT`):** Not built in Phase 7B-2 because the exact NIC portal offline extension JSON schema is marked `UNVERIFIED` and unconfirmed in this specification.
* **Consolidated E-Way Bill JSON (`NOT BUILT`):** Not built in Phase 7B-2 because the exact NIC `CEWB` bulk JSON schema is unconfirmed (no live portal sample attached).
