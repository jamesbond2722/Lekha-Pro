/**
 * gstr3bEnginePatch.ts
 * ---------------------------------------------------------------------------
 * Pure helpers extracted from the GSTR-3B spec so gstr3bEngine.ts can call
 * them without dragging the whole engine into new tests.
 *
 * Antigravity wiring (see MERGE_PATCH_BATCH_2.md Block 5):
 *   - In `gstr3bEngine.ts`, replace the inline Table 4 assembly with
 *     `assembleTable4(bridge)` where `bridge` is either `externalItc`
 *     (from Batch 3) or the internal default computed from voucher_gst_lines.
 *   - Call `assertTable4CInvariant(table4, booksInputGstPaise)` before
 *     returning the summary.
 *
 * Statutory grounding (Circular 170/02/2022-GST):
 *  4(A)(1) import goods, 4(A)(2) import services, 4(A)(3) RCM inward,
 *  4(A)(4) ISD, 4(A)(5) all other ITC (INCLUDES 17(5) blocked credit,
 *  EXCLUDES 16(4) time-barred & POS-restricted).
 *  4(B)(1) PERMANENT reversal = Rules 38, 42, 43 + 17(5) blocked credit.
 *  4(B)(2) TEMPORARY reversal = Rules 37, 37A, deferred/held.
 *  4(C) = 4(A) âˆ’ 4(B)(1) âˆ’ 4(B)(2); must equal Books Input GST.
 *  4(D)(1) = reclaimed from earlier 4(B)(2) â€” NEVER 17(5).
 *  4(D)(2) = 16(4) time-barred + POS-restricted.
 *
 * Integer paise only.
 * ---------------------------------------------------------------------------
 */
import type {
  GstHeadAmounts,
  Gstr3bExternalItcInputs,
} from '../../../src/shared/gstBatch2Types';

function zero(): GstHeadAmounts {
  return { igstPaise: 0, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 };
}

function clone(h: GstHeadAmounts | undefined | null): GstHeadAmounts {
  if (!h) return zero();
  return {
    igstPaise: Math.max(0, Math.trunc(h.igstPaise)),
    cgstPaise: Math.max(0, Math.trunc(h.cgstPaise)),
    sgstPaise: Math.max(0, Math.trunc(h.sgstPaise)),
    cessPaise: Math.max(0, Math.trunc(h.cessPaise)),
  };
}

function sumHeads(...rows: GstHeadAmounts[]): GstHeadAmounts {
  return rows.reduce<GstHeadAmounts>(
    (acc, r) => ({
      igstPaise: acc.igstPaise + r.igstPaise,
      cgstPaise: acc.cgstPaise + r.cgstPaise,
      sgstPaise: acc.sgstPaise + r.sgstPaise,
      cessPaise: acc.cessPaise + r.cessPaise,
    }),
    zero(),
  );
}

function subHeads(a: GstHeadAmounts, ...subs: GstHeadAmounts[]): GstHeadAmounts {
  return subs.reduce<GstHeadAmounts>(
    (acc, s) => ({
      igstPaise: acc.igstPaise - s.igstPaise,
      cgstPaise: acc.cgstPaise - s.cgstPaise,
      sgstPaise: acc.sgstPaise - s.sgstPaise,
      cessPaise: acc.cessPaise - s.cessPaise,
    }),
    clone(a),
  );
}

export interface Gstr3bTable4 {
  A1_importGoods: GstHeadAmounts;
  A2_importServices: GstHeadAmounts;
  A3_rcm: GstHeadAmounts;
  A4_isd: GstHeadAmounts;
  A5_allOther: GstHeadAmounts;
  /** 4(A) total = A1+A2+A3+A4+A5. */
  A_total: GstHeadAmounts;
  B1_permanent: GstHeadAmounts;
  B2_temporary: GstHeadAmounts;
  /** 4(C) = A_total âˆ’ B1 âˆ’ B2. Must equal Books Input GST. */
  C_netItc: GstHeadAmounts;
  D1_reclaimedFromEarlierB2: GstHeadAmounts;
  D2_16_4_and_pos: GstHeadAmounts;
}

/**
 * Assemble Table 4 from either:
 *   (a) Batch 3's `gstr3bItcBridge` output (externalItc), or
 *   (b) Batch 2's internal default (voucher_gst_lines aggregated upstream and
 *       handed in via `internalFallback`).
 *
 * Callers MUST pass at least one; if neither is passed, this returns all-zero
 * Table 4 which triggers a "file with caution" warning downstream.
 */
export function assembleTable4(
  externalItc: Gstr3bExternalItcInputs | null | undefined,
  internalFallback?: {
    availableAllOther: GstHeadAmounts;
    rcm?: GstHeadAmounts;
    reversedRule42_43?: GstHeadAmounts;
    reversedOthers?: GstHeadAmounts;
    reclaimedFromEarlierB2?: GstHeadAmounts;
    reversed16_4?: GstHeadAmounts;
  } | null,
): Gstr3bTable4 {
  const src = externalItc ?? null;

  const A1 = clone(src?.itcAvailableImportGoods ?? zero());
  const A2 = clone(src?.itcAvailableImportServices ?? zero());
  const A3 = clone(src?.itcAvailableRcm ?? internalFallback?.rcm ?? zero());
  const A4 = clone(src?.itcAvailableIsd ?? zero());
  const A5 = clone(
    src?.itcAvailableAllOther ?? internalFallback?.availableAllOther ?? zero(),
  );

  const B1 = clone(
    src?.itcReversedRule42_43 ?? internalFallback?.reversedRule42_43 ?? zero(),
  );
  const B2 = clone(
    src?.itcReversedOthers ?? internalFallback?.reversedOthers ?? zero(),
  );

  const D1 = clone(
    src?.itcReclaimedFromEarlier4B2 ?? internalFallback?.reclaimedFromEarlierB2 ?? zero(),
  );
  const D2 = clone(
    src?.itcReversed16_4 ?? internalFallback?.reversed16_4 ?? zero(),
  );

  const A_total = sumHeads(A1, A2, A3, A4, A5);
  const C_netItc = subHeads(A_total, B1, B2);

  return {
    A1_importGoods: A1,
    A2_importServices: A2,
    A3_rcm: A3,
    A4_isd: A4,
    A5_allOther: A5,
    A_total,
    B1_permanent: B1,
    B2_temporary: B2,
    C_netItc,
    D1_reclaimedFromEarlierB2: D1,
    D2_16_4_and_pos: D2,
  };
}

export interface Table4InvariantViolation {
  head: 'igst' | 'cgst' | 'sgst' | 'cess';
  table4Cpaise: number;
  booksInputGstPaise: number;
  deltaPaise: number;
}

/**
 * Circular 170/02/2022 invariant: Table 4(C) net ITC per head must equal the
 * books Input GST per head. Returns a list of violations (empty array => OK).
 * Never throws; caller decides severity.
 */
export function checkTable4CInvariant(
  table4: Gstr3bTable4,
  booksInputGst: GstHeadAmounts,
): Table4InvariantViolation[] {
  const violations: Table4InvariantViolation[] = [];
  const heads: Array<{ h: 'igst' | 'cgst' | 'sgst' | 'cess'; k: keyof GstHeadAmounts }> = [
    { h: 'igst', k: 'igstPaise' },
    { h: 'cgst', k: 'cgstPaise' },
    { h: 'sgst', k: 'sgstPaise' },
    { h: 'cess', k: 'cessPaise' },
  ];
  for (const { h, k } of heads) {
    const table4C = table4.C_netItc[k];
    const books = booksInputGst[k];
    if (table4C !== books) {
      violations.push({
        head: h,
        table4Cpaise: table4C,
        booksInputGstPaise: books,
        deltaPaise: table4C - books,
      });
    }
  }
  return violations;
}

/**
 * Guard: 4(C) MUST never go negative per head. If it does, the caller must
 * reclassify gross 2B ITC into 4(A)(5) and 17(5) blocked credit into 4(B)(1)
 * so the reversal side is fully captured. Returns true when any head < 0.
 */
export function table4CHasNegative(table4: Gstr3bTable4): boolean {
  return (
    table4.C_netItc.igstPaise < 0 ||
    table4.C_netItc.cgstPaise < 0 ||
    table4.C_netItc.sgstPaise < 0 ||
    table4.C_netItc.cessPaise < 0
  );
}
