# Reachability proof (Phase 3C)

Generated from the real code (the old `buildSidebarNavGroups`, `buildGatewayMenuItems` and `buildGoToOptions` were run with every entry clicked, and the screen each one opens was recorded). Only screens enabled in `src/config/releaseScope.ts` are counted.

## BEFORE (old sidebar, Gateway menu and Go To)

Enabled screens reachable: **38**

| # | Screen (AppView) | Reached from |
|---|---|---|
| 1 | accountsHub | Gateway, Go To |
| 2 | backupRestore | Go To, Sidebar |
| 3 | balanceSheet | Gateway, Go To, Sidebar |
| 4 | banking | Gateway, Go To, Sidebar |
| 5 | billsOutstanding | Gateway, Go To, Sidebar |
| 6 | capitalNote | Go To |
| 7 | compliance | Gateway, Go To |
| 8 | configure | Go To, Sidebar |
| 9 | dashboard | Sidebar |
| 10 | dataHub | Gateway, Go To |
| 11 | daybook | Gateway, Go To, Sidebar |
| 12 | editLog | Go To |
| 13 | fixedAssetsSchedule | Sidebar |
| 14 | gstHub | Gateway, Go To, Sidebar |
| 15 | institution | Gateway, Go To |
| 16 | inventoryHub | Gateway, Go To |
| 17 | ledgerStatement | Gateway, Go To, Sidebar |
| 18 | masters | Gateway, Sidebar |
| 19 | partners | Gateway, Sidebar |
| 20 | plugins | Go To, Sidebar |
| 21 | pnl | Gateway, Go To, Sidebar |
| 22 | purchaseHub | Gateway, Go To |
| 23 | ratioAndCashFlow | Go To |
| 24 | reconciliationWorkbench | Sidebar |
| 25 | salesHub | Gateway, Go To |
| 26 | scanBill | Sidebar |
| 27 | stockHub | Gateway, Go To, Sidebar |
| 28 | stockSummary | Go To |
| 29 | systemCheck | Go To |
| 30 | taxCenter | Gateway, Go To, Sidebar |
| 31 | taxHub | Gateway, Go To |
| 32 | trialBalance | Gateway, Go To, Sidebar |
| 33 | universalReport | Gateway, Go To |
| 34 | voiceAssistant | Sidebar |
| 35 | vouchers | Gateway, Go To, Sidebar |
| 36 | xmlMigration | Go To, Sidebar |
| 37 | yearEndClosing | Go To |
| 38 | yearEndPack | Sidebar |

Not counted: `exceptionReports` (opened by one Go To entry but not enabled in releaseScope, so it is hidden today), `gstSummary` (disabled), and screens that only open inside another screen (for example Blocked ITC and Statutory Updates, which are inside the GST area and are hub sections).

Screens that no hub covered before Phase 3C (placed into hubs by this phase): compliance, editLog, institution, masters, ratioAndCashFlow, systemCheck, universalReport, yearEndClosing.

## AFTER (new sidebar: Home + six hub entries)

Counts (from `tests/sidebarReachability.test.ts`, output pasted in CHANGES.md): views before **38**, reachable after **38** (1 step: 7, 2 steps: 31), not reachable **0**.

1 step = a sidebar entry (Home, Sales Hub, Purchase Hub, Stock Hub, Accounts Hub, Tax and Compliance Hub, Data and Settings). 2 steps = a hub entry, then a section. Where several sections open the same screen, the first is shown.

| Screen (AppView) | Steps | How to reach it |
|---|---|---|
| accountsHub | 1 | Sidebar > Accounts Hub |
| backupRestore | 2 | Data and Settings > Backup and Restore |
| balanceSheet | 2 | Accounts Hub > Balance Sheet |
| banking | 2 | Tax and Compliance Hub > Banking and BRS |
| billsOutstanding | 2 | Sales Hub > Customers Outstanding (also 1 more) |
| capitalNote | 2 | Tax and Compliance Hub > Partners' Capital Note |
| compliance | 2 | Tax and Compliance Hub > Due Dates Calendar |
| configure | 2 | Data and Settings > Settings |
| dashboard | 1 | Sidebar > Home |
| dataHub | 1 | Sidebar > Data and Settings |
| daybook | 2 | Sales Hub > Sales Register (also 2 more) |
| editLog | 2 | Data and Settings > Edit Log |
| fixedAssetsSchedule | 2 | Accounts Hub > Fixed Assets Schedule |
| gstHub | 2 | Tax and Compliance Hub > GST Returns |
| institution | 2 | Accounts Hub > School / Trust DCB |
| inventoryHub | 2 | Stock Hub > Godowns (also 5 more) |
| ledgerStatement | 2 | Accounts Hub > Ledger Vouchers |
| masters | 2 | Accounts Hub > Parties and Items (Masters) |
| partners | 2 | Tax and Compliance Hub > Partners and Capital |
| plugins | 2 | Data and Settings > AI Plugin Studio |
| pnl | 2 | Accounts Hub > Profit and Loss |
| purchaseHub | 1 | Sidebar > Purchase Hub |
| ratioAndCashFlow | 2 | Accounts Hub > Ratio Analysis and Cash Flow |
| reconciliationWorkbench | 2 | Accounts Hub > Reconciliation |
| salesHub | 1 | Sidebar > Sales Hub |
| scanBill | 2 | Purchase Hub > Scan Bill (AI) |
| stockHub | 1 | Sidebar > Stock Hub |
| stockSummary | 2 | Stock Hub > Stock Summary (also 1 more) |
| systemCheck | 2 | Data and Settings > System Check |
| taxCenter | 2 | Tax and Compliance Hub > TDS and Tax |
| taxHub | 1 | Sidebar > Tax and Compliance Hub |
| trialBalance | 2 | Accounts Hub > Trial Balance |
| universalReport | 2 | Accounts Hub > Cash Book (also 4 more) |
| voiceAssistant | 2 | Data and Settings > Voice and Quick Entry (AI) |
| vouchers | 2 | Sales Hub > Sales Invoice (also 14 more) |
| xmlMigration | 2 | Data and Settings > Import and Migration |
| yearEndClosing | 2 | Data and Settings > Year-End Closing |
| yearEndPack | 2 | Accounts Hub > Year-End CA Pack |

Placed into hubs by this phase (they had no hub before): Masters, Ratio Analysis and Cash Flow, Report viewer (Cash Book, Bank Book, Receivables Ageing, Payables Ageing, Cost Centre Summary) and School / Trust DCB in the Accounts Hub; Due Dates Calendar in the Tax and Compliance Hub; Edit Log, Year-End Closing and System Check in the Data and Settings hub.

Still reachable only by Gateway key, Go To or F11 (not counted in BEFORE): Company Features (`features`). Not enabled in the release scope, so hidden today and not placed: Exception Reports (`exceptionReports`).
