/**
 * gstSetOffRule88A.ts
 * ---------------------------------------------------------------------------
 * Split from gstSetOffEngine.ts (Batch 2). Rule 88A ordering logic only:
 * IGST-first exhaustion + cash-minimising split across CGST/SGST outputs +
 * CGST↔SGST cross-utilisation ban + Cess→Cess only.
 * ---------------------------------------------------------------------------
 */
import type { GstHeadAmounts, StatutoryWarning } from '../../../src/shared/gstBatch2Types';

export function zero(): GstHeadAmounts {
  return { igstPaise: 0, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 };
}

export function clone(h: GstHeadAmounts): GstHeadAmounts {
  return { igstPaise: h.igstPaise, cgstPaise: h.cgstPaise, sgstPaise: h.sgstPaise, cessPaise: h.cessPaise };
}

export function sum(h: GstHeadAmounts): number {
  return h.igstPaise + h.cgstPaise + h.sgstPaise + h.cessPaise;
}

export function assertInt(name: string, v: number): void {
  if (!Number.isInteger(v)) throw new Error(`[gstSetOffEngine] ${name} must be integer paise; got ${v}`);
  if (v < 0) throw new Error(`[gstSetOffEngine] ${name} must be >= 0; got ${v}`);
}

export interface Rule88AState {
  paidByIgstCredit: GstHeadAmounts;
  paidByCgstCredit: GstHeadAmounts;
  paidBySgstCredit: GstHeadAmounts;
  paidByCessCredit: GstHeadAmounts;
  paidInCash: GstHeadAmounts;
  remainingItc: GstHeadAmounts;
  remOutIgst: number;
  remOutCgst: number;
  remOutSgst: number;
  remOutCess: number;
  itcIgst: number;
  itcCgst: number;
  itcSgst: number;
  itcCess: number;
}

export function computeRule88AOrdering(input: {
  output: { igstPaise: number; cgstPaise: number; sgstPaise: number; cessPaise: number; rcmLiability: GstHeadAmounts };
  availableItc: GstHeadAmounts;
  igstOnly?: boolean;
}): Rule88AState {
  const state: Rule88AState = {
    paidByIgstCredit: zero(), paidByCgstCredit: zero(),
    paidBySgstCredit: zero(), paidByCessCredit: zero(),
    paidInCash: zero(), remainingItc: zero(),
    remOutIgst: Math.max(0, input.output.igstPaise),
    remOutCgst: Math.max(0, input.output.cgstPaise),
    remOutSgst: Math.max(0, input.output.sgstPaise),
    remOutCess: Math.max(0, input.output.cessPaise),
    itcIgst: input.availableItc.igstPaise,
    itcCgst: input.availableItc.cgstPaise,
    itcSgst: input.availableItc.sgstPaise,
    itcCess: input.availableItc.cessPaise,
  };
  // RCM liability → 100% cash.
  state.paidInCash.igstPaise += input.output.rcmLiability.igstPaise;
  state.paidInCash.cgstPaise += input.output.rcmLiability.cgstPaise;
  state.paidInCash.sgstPaise += input.output.rcmLiability.sgstPaise;
  state.paidInCash.cessPaise += input.output.rcmLiability.cessPaise;
  // 1) IGST vs IGST output.
  { const used = Math.min(state.itcIgst, state.remOutIgst); state.paidByIgstCredit.igstPaise = used; state.itcIgst -= used; state.remOutIgst -= used; }
  // 2) IGST cash-minimising split across CGST/SGST (larger deficit first).
  if (state.itcIgst > 0 && (state.remOutCgst > 0 || state.remOutSgst > 0)) {
    let remaining = state.itcIgst;
    while (remaining > 0 && (state.remOutCgst > 0 || state.remOutSgst > 0)) {
      const netCgstDeficit = state.remOutCgst - state.itcCgst;
      const netSgstDeficit = state.remOutSgst - state.itcSgst;
      const target =
        netCgstDeficit !== netSgstDeficit
          ? (netCgstDeficit > netSgstDeficit ? 'cgst' : 'sgst')
          : (state.remOutCgst >= state.remOutSgst ? 'cgst' : 'sgst');
      if (target === 'cgst' && state.remOutCgst > 0) {
        const used = Math.min(remaining, state.remOutCgst);
        state.paidByIgstCredit.cgstPaise += used; remaining -= used; state.remOutCgst -= used;
      } else if (target === 'sgst' && state.remOutSgst > 0) {
        const used = Math.min(remaining, state.remOutSgst);
        state.paidByIgstCredit.sgstPaise += used; remaining -= used; state.remOutSgst -= used;
      } else break;
    }
    state.itcIgst = remaining;
  }
  if (input.igstOnly) return state;
  // 3) CGST credit vs CGST then IGST output.
  { const used = Math.min(state.itcCgst, state.remOutCgst); state.paidByCgstCredit.cgstPaise = used; state.itcCgst -= used; state.remOutCgst -= used; }
  { const used = Math.min(state.itcCgst, state.remOutIgst); state.paidByCgstCredit.igstPaise = used; state.itcCgst -= used; state.remOutIgst -= used; }
  // 4) SGST credit vs SGST then IGST output.
  { const used = Math.min(state.itcSgst, state.remOutSgst); state.paidBySgstCredit.sgstPaise = used; state.itcSgst -= used; state.remOutSgst -= used; }
  { const used = Math.min(state.itcSgst, state.remOutIgst); state.paidBySgstCredit.igstPaise = used; state.itcSgst -= used; state.remOutIgst -= used; }
  // 5) Cess vs Cess.
  { const used = Math.min(state.itcCess, state.remOutCess); state.paidByCessCredit.cessPaise = used; state.itcCess -= used; state.remOutCess -= used; }
  return state;
}

export function finalizeRule88A(state: Rule88AState): {
  paidInCash: GstHeadAmounts;
  remainingItc: GstHeadAmounts;
} {
  return {
    paidInCash: {
      igstPaise: state.paidInCash.igstPaise + state.remOutIgst,
      cgstPaise: state.paidInCash.cgstPaise + state.remOutCgst,
      sgstPaise: state.paidInCash.sgstPaise + state.remOutSgst,
      cessPaise: state.paidInCash.cessPaise + state.remOutCess,
    },
    remainingItc: {
      igstPaise: state.itcIgst, cgstPaise: state.itcCgst,
      sgstPaise: state.itcSgst, cessPaise: state.itcCess,
    },
  };
}