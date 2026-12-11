/**
 * LekhaPro: Phase P12 — Declarative Plugin Proposal Validator & Row Mapper
 * Rule R6b: Plugins NEVER write. They only attach declarative proposals from the P8 whitelist.
 * Rule: Strictly <= 300 lines.
 */

import type { PluginProposalSpec } from '../../../src/shared/pluginTypes';
import {
  ALLOWED_PROPOSAL_TYPES,
  ALLOWED_PROPOSAL_VOUCHER_TYPES,
  type CreateProposalInput
} from '../proposals/proposalTypes';

export const MAX_PROPOSALS_PER_PLUGIN_RUN = 200;

export interface ProposalValidationIssue {
  code: string;
  message: string;
}

export function validatePluginProposalSpec(
  spec: unknown,
  knownColumns?: ReadonlySet<string>
): ProposalValidationIssue[] {
  const issues: ProposalValidationIssue[] = [];
  if (!spec || typeof spec !== 'object') {
    issues.push({ code: 'INVALID_SPEC', message: 'Proposal block must be a JSON object.' });
    return issues;
  }

  const s = spec as Record<string, any>;
  if (!ALLOWED_PROPOSAL_TYPES.has(String(s.type))) {
    issues.push({
      code: 'DISALLOWED_PROPOSAL_TYPE',
      message: `Proposal type "${String(s.type)}" is not allowed. Only voucherDraft and stockOpeningSet are permitted.`
    });
    return issues;
  }

  if (!s.rowKeyColumn || typeof s.rowKeyColumn !== 'string') {
    issues.push({ code: 'MISSING_ROW_KEY', message: 'Proposal must declare rowKeyColumn for deduplication.' });
  } else if (knownColumns && knownColumns.size > 0 && !knownColumns.has(s.rowKeyColumn)) {
    issues.push({ code: 'UNKNOWN_COLUMN', message: `rowKeyColumn "${s.rowKeyColumn}" is not in the plugin columns.` });
  }

  if (s.type === 'voucherDraft') {
    if (!ALLOWED_PROPOSAL_VOUCHER_TYPES.has(String(s.voucherType))) {
      issues.push({
        code: 'DISALLOWED_VOUCHER_TYPE',
        message: `Voucher type "${String(s.voucherType)}" is not permitted in plugin proposals.`
      });
    }
    if (!Array.isArray(s.lines) || s.lines.length < 2) {
      issues.push({ code: 'INVALID_LINES', message: 'voucherDraft proposal must have at least 2 Dr/Cr lines.' });
    } else {
      let hasDr = false;
      let hasCr = false;
      for (const line of s.lines) {
        if (line?.side === 'Dr') hasDr = true;
        else if (line?.side === 'Cr') hasCr = true;
        else issues.push({ code: 'INVALID_SIDE', message: 'Each proposal line must have side "Dr" or "Cr".' });

        if (!line?.amount?.column) {
          issues.push({ code: 'MISSING_AMOUNT_COL', message: 'Each proposal line must specify amount.column.' });
        } else if (knownColumns && knownColumns.size > 0 && !knownColumns.has(line.amount.column)) {
          issues.push({ code: 'UNKNOWN_COLUMN', message: `Amount column "${line.amount.column}" is not in plugin columns.` });
        }
        if (!line?.ledger?.column && !line?.ledger?.name) {
          issues.push({ code: 'MISSING_LEDGER_REF', message: 'Each proposal line must specify ledger.column or ledger.name.' });
        }
      }
      if (!hasDr || !hasCr) {
        issues.push({ code: 'UNBALANCED_SIDES', message: 'voucherDraft proposal must include both Debit (Dr) and Credit (Cr) lines.' });
      }
    }
  } else if (s.type === 'stockOpeningSet') {
    for (const reqKey of ['itemColumn', 'openingQtyMilliColumn', 'openingValuePaiseColumn']) {
      if (!s[reqKey] || typeof s[reqKey] !== 'string') {
        issues.push({ code: 'MISSING_FIELD', message: `stockOpeningSet proposal requires ${reqKey}.` });
      } else if (knownColumns && knownColumns.size > 0 && !knownColumns.has(s[reqKey])) {
        issues.push({ code: 'UNKNOWN_COLUMN', message: `Column "${s[reqKey]}" is not in plugin columns.` });
      }
    }
  }

  return issues;
}

export function buildProposalsFromPluginRows(opts: {
  pluginId: string;
  pluginName: string;
  period: string;
  defaultDate: string;
  spec: PluginProposalSpec;
  rows: Array<Record<string, unknown>>;
}): { proposals: CreateProposalInput[]; errors: string[] } {
  const errors: string[] = [];
  if (opts.rows.length > MAX_PROPOSALS_PER_PLUGIN_RUN) {
    return {
      proposals: [],
      errors: [`Plugin returned ${opts.rows.length} rows, exceeding the safety limit of ${MAX_PROPOSALS_PER_PLUGIN_RUN} proposals per run.`]
    };
  }

  const proposals: CreateProposalInput[] = [];
  const spec = opts.spec;

  for (let i = 0; i < opts.rows.length; i++) {
    const row = opts.rows[i];
    const rowKey = String(row[spec.rowKeyColumn] ?? `row_${i}`);

    if (spec.type === 'stockOpeningSet') {
      const itemId = String(row[spec.itemColumn] ?? '');
      const itemName = spec.itemNameColumn ? String(row[spec.itemNameColumn] ?? itemId) : itemId;
      const newQty = Math.round(Number(row[spec.openingQtyMilliColumn] ?? 0));
      const newVal = Math.round(Number(row[spec.openingValuePaiseColumn] ?? 0));
      if (!itemId || newQty < 0 || newVal < 0) {
        errors.push(`Row ${i + 1}: invalid stock opening values.`);
        continue;
      }
      proposals.push({
        sourceType: 'plugin',
        sourceId: opts.pluginId,
        rowKey,
        period: opts.period,
        proposalType: 'stockOpeningSet',
        reason: `${opts.pluginName}: Set opening stock for ${itemName}`,
        payload: {
          itemId,
          itemName,
          newOpeningQtyMilli: newQty,
          newOpeningValuePaise: newVal
        }
      });
    } else {
      let dr = 0;
      let cr = 0;
      const entries = spec.lines.map((line) => {
        const amt = Math.round(Math.abs(Number(row[line.amount.column] ?? 0)));
        if (line.side === 'Dr') dr += amt;
        else cr += amt;
        const ledgerId = line.ledger.column ? String(row[line.ledger.column] ?? '') : String(line.ledger.name ?? '');
        return {
          ledgerId,
          ledgerName: line.ledger.name || ledgerId,
          type: line.side,
          amountPaise: amt
        };
      });
      if (dr <= 0 || dr !== cr) {
        errors.push(`Row ${i + 1}: unbalanced journal (Dr ${dr} != Cr ${cr}).`);
        continue;
      }
      const date = (spec.dateColumn && row[spec.dateColumn] ? String(row[spec.dateColumn]) : opts.defaultDate);
      proposals.push({
        sourceType: 'plugin',
        sourceId: opts.pluginId,
        rowKey,
        period: opts.period,
        proposalType: 'voucherDraft',
        reason: `${opts.pluginName}: ${spec.narration}`,
        payload: {
          voucherType: spec.voucherType,
          date,
          narration: spec.narration,
          entries
        }
      });
    }
  }

  return { proposals, errors };
}
