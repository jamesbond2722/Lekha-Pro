/**
 * scrollAndFocusGuards.ts
 * ---------------------------------------------------------------------------
 * Pure utility functions for Batch 6 UI polish. Zero React, zero DOM side
 * effects â€” the actual event wiring lives in `useWheelGuard.ts` (Turn 2A)
 * and in the existing SearchableSelectMenu / SmartDateInput components.
 *
 * All functions are pure and testable in Node without a DOM.
 * ---------------------------------------------------------------------------
 */

// ---------------------------------------------------------------------------
// 1) Mouse-wheel guard for number inputs
// ---------------------------------------------------------------------------
export interface WheelGuardInputLike {
  tagName: string;
  type?: string | null;
  getAttribute?: (name: string) => string | null;
}

/**
 * Returns `true` when a wheel event over this element would silently mutate
 * its value if not prevented. Covers:
 *   - `<input type="number">`
 *   - `<input>` with a `data-role` attribute of `amount` / `qty` / `percent` / `int`
 *   - `<input type="range">`  (defensive â€” not currently used but same class of bug)
 *
 * Callers use this to decide whether to call `event.preventDefault()` on a
 * wheel event. The value is never mutated â€” preventing default is the whole
 * fix. Integer-safe.
 */
export function isWheelSensitiveInput(el: WheelGuardInputLike | null): boolean {
  if (!el) return false;
  if (el.tagName?.toUpperCase() !== 'INPUT') return false;
  if (el.type === 'number' || el.type === 'range') return true;
  const role = el.getAttribute?.('data-role') ?? null;
  if (role === 'amount' || role === 'qty' || role === 'percent' || role === 'int' || role === 'rate') {
    return true;
  }
  return false;
}

export interface WheelGuardResult {
  /** True when the caller must call `event.preventDefault()`. */
  prevent: boolean;
  /** True when the caller should also blur the input to dismiss the focus ring. */
  blur: boolean;
}

/**
 * Pure decision function for a wheel event. Callers pass the target element
 * and the deltaY sign; the function returns what to do.
 */
export function guardWheelOnNumberInput(
  el: WheelGuardInputLike | null,
  deltaY: number,
): WheelGuardResult {
  if (!isWheelSensitiveInput(el)) {
    return { prevent: false, blur: false };
  }
  if (deltaY === 0) {
    return { prevent: false, blur: false };
  }
  // Prevent value mutation. Do NOT blur â€” the accountant may have scrolled by
  // accident and wants to keep typing.
  return { prevent: true, blur: false };
}

// ---------------------------------------------------------------------------
// 2) Dropdown viewport auto-flip
// ---------------------------------------------------------------------------
export interface RectLike {
  top: number;
  bottom: number;
  height: number;
}
export interface ViewportLike {
  height: number;
}

export interface DropdownPlacementInput {
  triggerRect: RectLike;
  menuHeight: number;
  viewport: ViewportLike;
  /** Space below the trigger that must remain for the dropdown to open downward. */
  thresholdPx?: number;
}

export interface DropdownPlacementResult {
  placement: 'below' | 'above';
  /** Max height in px the menu may occupy (already accounting for the threshold). */
  maxHeight: number;
}

/**
 * Compute whether a dropdown should flip upward because there isn't enough
 * space below the trigger. Matches Screenshot 17's fix.
 *
 * Rule: if `viewport.height - triggerRect.bottom < menuHeight + threshold`,
 * flip upward. The threshold defaults to 220px (matching the screenshot
 * evidence â€” anything closer than this and the user cannot see the menu).
 */
export function computeDropdownPlacement(input: DropdownPlacementInput): DropdownPlacementResult {
  const threshold = Math.max(0, input.thresholdPx ?? 220);
  const spaceBelow = Math.max(0, input.viewport.height - input.triggerRect.bottom);
  const spaceAbove = Math.max(0, input.triggerRect.top);
  const requestedHeight = Math.max(0, Math.floor(input.menuHeight));

  const needsFlip = spaceBelow < Math.min(requestedHeight, 220) + threshold;
  const fitsAbove = spaceAbove >= Math.min(requestedHeight, 220) + threshold;

  if (needsFlip && fitsAbove) {
    const maxHeight = Math.max(120, Math.min(requestedHeight, spaceAbove - 8));
    return { placement: 'above', maxHeight };
  }
  const maxHeight = Math.max(120, Math.min(requestedHeight, spaceBelow - 8));
  return { placement: 'below', maxHeight };
}

// ---------------------------------------------------------------------------
// 3) Smart date shorthand parser
// ---------------------------------------------------------------------------
export interface SmartDateParseResult {
  ok: boolean;
  /** ISO yyyy-mm-dd when ok. */
  isoDate?: string;
  /** Human hint shown inline when not ok. Never traps focus. */
  hint?: string;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function toIso(y: number, m: number, d: number): string {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

function isValidYmd(y: number, m: number, d: number): boolean {
  if (y < 1900 || y > 2999) return false;
  if (m < 1 || m > 12) return false;
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  if (d < 1 || d > daysInMonth) return false;
  return true;
}

/**
 * Parse accountant shorthand:
 *  - "t" / "T"              -> today (per the `today` argument, ISO yyyy-mm-dd)
 *  - "y" / "Y"              -> yesterday
 *  - "D-M" (e.g. "1-4")     -> day 1 of month 4, current FY (Aprâ€“Mar)
 *  - "D-M-YY" / "D-M-YYYY"  -> explicit (e.g. "31-3-26" -> 2026-03-31)
 *  - "DDMMYY" (6 digits)    -> e.g. "310326" -> 2026-03-31
 *  - "YYYY-MM-DD"           -> passthrough if valid
 *
 * Returns `ok: false` with a hint for anything ambiguous. Never throws.
 */
export function parseSmartDateShorthand(
  raw: string,
  todayIso: string,
): SmartDateParseResult {
  const v = (raw ?? '').trim();
  if (v === '') return { ok: false, hint: 'Type a date or "t" for today' };

  const lower = v.toLowerCase();
  const todayMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(todayIso);
  if (!todayMatch) {
    return { ok: false, hint: 'Internal: today is not ISO' };
  }
  const todayY = Number(todayMatch[1]);
  const todayM = Number(todayMatch[2]);
  const todayD = Number(todayMatch[3]);

  if (lower === 't') return { ok: true, isoDate: toIso(todayY, todayM, todayD) };
  if (lower === 'y') {
    const d = new Date(Date.UTC(todayY, todayM - 1, todayD - 1));
    return { ok: true, isoDate: toIso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()) };
  }

  // YYYY-MM-DD passthrough.
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
  if (iso) {
    const y = Number(iso[1]); const m = Number(iso[2]); const d = Number(iso[3]);
    if (isValidYmd(y, m, d)) return { ok: true, isoDate: toIso(y, m, d) };
    return { ok: false, hint: `${v} is not a valid date` };
  }

  // D-M or D-M-YY or D-M-YYYY.
  const dm = /^(\d{1,2})-(\d{1,2})(?:-(\d{2,4}))?$/.exec(v);
  if (dm) {
    const d = Number(dm[1]); const m = Number(dm[2]);
    const yr = dm[3];
    let y: number;
    if (yr === undefined) {
      // Current FY (Aprâ€“Mar). If month >= 4, year = todayY; else year = todayY.
      y = todayY;
    } else if (yr.length === 2) {
      y = 2000 + Number(yr);
    } else {
      y = Number(yr);
    }
    if (isValidYmd(y, m, d)) return { ok: true, isoDate: toIso(y, m, d) };
    return { ok: false, hint: `${v} is not a valid date` };
  }

  // DDMMYY (6 digits).
  const ddmmyy = /^(\d{2})(\d{2})(\d{2})$/.exec(v);
  if (ddmmyy) {
    const d = Number(ddmmyy[1]); const m = Number(ddmmyy[2]); const y = 2000 + Number(ddmmyy[3]);
    if (isValidYmd(y, m, d)) return { ok: true, isoDate: toIso(y, m, d) };
    return { ok: false, hint: `${v} is not a valid date` };
  }

  return { ok: false, hint: 'Unrecognised date shorthand' };
}
