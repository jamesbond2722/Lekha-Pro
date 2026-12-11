# LekhaPro glossary

One word, one meaning, everywhere in the product. This list is the source for
the Help > Glossary screen and for `src/content/labels.ts`.

| Use this word | Never use | Meaning |
|---|---|---|
| Company | Workspace, entity, organisation (in menus) | The books you are working in |
| Financial year | Fiscal, session | The April to March period |
| Ledger | Account head | One account in the books |
| Group | Category (for accounts) | A set of ledgers |
| Voucher | Entry, transaction (in Classic mode) | One recorded transaction |
| Backup file | Archive, snapshot | A saved copy of company data |
| Company Features | Plugins, modules, add-ons | Things you can turn on or off |
| Home | Dashboard | The first screen |
| Change History | Audit trail (in menus) | Record of who changed what |
| Input tax credit | ITC | GST paid on purchases that can be set off |
| Demand, Collection and Balance | DCB | Fees due, received and pending |
| Reverse charge | RCM | GST paid by the buyer instead of the seller |
| Bank reconciliation | BRS | Matching the books with the bank statement |

## Abbreviations that may be used without spelling out

GST, GSTIN, TDS, TCS, PAN, HSN, SAC, PF, ESI, FY, Dr, Cr, UPI, MSME, A/c.

Every other short form is written out the first time on a screen, for example
"Demand, Collection and Balance (DCB)", and shows its meaning on hover.

## Words that must never appear in the product

Hub, Center/Centre, Workspace, Engine, Archive, Atomic, Smart, Suite, Module,
Plugin, Pack, Windows App, Dashboard.

The name "Tally" appears only where compatibility is the point: import, export,
and key equivalents.


## GST, E-Invoice, E-Way Bill & Analysis Terms (Phase 10A/10B)
| Term | Plain-English Meaning | Source Code Reference |
|---|---|---|
| **IRN** | Unique 64-character Invoice Reference Number issued by the GST e-Invoice portal | `src/shared/gstGlossary.ts` |
| **IRP** | Invoice Registration Portal — validates INV-01 JSON and returns IRN + signed QR | `src/shared/gstGlossary.ts` |
| **Ack No** | Acknowledgement number returned by the IRP when an e-Invoice is registered | `src/shared/gstGlossary.ts` |
| **Part-A** | Invoice, seller, buyer, HSN, and value block of a NIC Form EWB-01 E-Way Bill | `electron/engine/gst/ewayPayloadBuilder.ts` |
| **Part-B** | Transport mode, vehicle number, and LR/doc block (updated when vehicle changes) | `electron/engine/gst/ewayPartBEngine.ts` |
| **SupTyp** | INV-01 supply type code (`B2B`, `SEZWP`, `SEZWOP`, `EXPWP`, `EXPWOP`, `DEXP`) | `electron/engine/gst/einvoiceTypes.ts` |
| **RCM** | Reverse Charge Mechanism — recipient pays GST directly instead of supplier | `src/shared/gstGlossary.ts` |
| **SEZ** | Special Economic Zone — zero-rated supply with (`SEZWP`) or without (`SEZWOP`) IGST | `src/shared/gstGlossary.ts` |
| **Deemed Export** | Notified domestic supplies in India (`DEXP`) treated like exports under GST | `src/shared/gstGlossary.ts` |
| **Effective Rate** | Total value divided by total quantity (including free quantity), rounded to nearest paisa | `electron/engine/reports/partyItemAnalysisEngine.ts` |
| **Margin** | Sales value minus cost of goods sold, shown in rupees and basis-point percentage | `electron/engine/reports/partyItemAnalysisEngine.ts` |
| **Hub** | Grouped workspace screen (`Sales`, `Purchase`, `Stock`, `Accounts`, `Tax`, `Data`) | `src/components/hub/` |
