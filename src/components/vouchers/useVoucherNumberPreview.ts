import { useEffect, useRef } from 'react';
import { VoucherType } from '../../types';
import { VoucherDraftReturn } from '../../context/useVoucherDraft';

export function useVoucherNumberPreview(
  activeType: VoucherType,
  voucherDate: string,
  voucherNumber: string,
  editingVoucherId: string | undefined,
  voucherDraft: VoucherDraftReturn
) {
  // The voucher number shown here is only a PREVIEW. The posting engine assigns
  // the real, sequential number inside the save transaction (series:getNext
  // peeks at what it will be, so the screen never invents a number).
  const autoNumberRef = useRef<string>('');

  useEffect(() => {
    if (editingVoucherId) return;
    const db = (window as any).lekhaDb;
    if (!db?.query) return;

    let cancelled = false;
    db.query('series:getNext', { voucherType: activeType, voucherDate })
      .then((res: any) => {
        if (cancelled || !res?.voucherNumber) return;
        if (voucherNumber && voucherNumber !== autoNumberRef.current) return;
        autoNumberRef.current = res.voucherNumber;
        voucherDraft.setDraft((prev) => ({ ...prev, voucherNumber: res.voucherNumber }));
      })
      .catch((err: any) => {
        console.error('Could not read the next voucher number from the engine:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [activeType, voucherDate, editingVoucherId]);
}
