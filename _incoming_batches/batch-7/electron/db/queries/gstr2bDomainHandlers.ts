/**
 * gstr2bDomainHandlers.ts (shim)
 * ---------------------------------------------------------------------------
 * Batch 7: split into gstr2bLoadHandlers + gstr2bCommitHandlers. Public API
 * preserved.
 * ---------------------------------------------------------------------------
 */
export { loadGstr2bRows, loadBooksFor2b, loadItcReversalPeriod } from './gstr2bLoadHandlers';
export type { HandlerContext } from './gstr2bLoadHandlers';
export { saveGstr2bImport, runGstr2bMatch, setGstr2bAction, exportGstr2bCsv, postItcReversalJournal } from './gstr2bCommitHandlers';
export type { ItcReversalPeriodData } from './gstr2bCommitHandlers';