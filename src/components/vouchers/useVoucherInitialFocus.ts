import { useEffect } from 'react';
import { focusFirstDataField } from './voucherFocus';

/** Focuses the first data-entry field on mount and whenever the voucher type changes. */
export function useVoucherInitialFocus(
  activeType: string,
  isDisplayMode: boolean,
  fallback: () => void
): void {
  useEffect(() => {
    if (isDisplayMode) return;
    let attempts = 0;
    let frame = 0;

    const tryFocus = () => {
      if (focusFirstDataField({ startAtLedger: true })) return;
      attempts += 1;
      if (attempts < 3) {
        frame = requestAnimationFrame(tryFocus);
        return;
      }
      fallback();
    };

    frame = requestAnimationFrame(tryFocus);
    return () => cancelAnimationFrame(frame);
  }, [activeType, isDisplayMode]);
}
