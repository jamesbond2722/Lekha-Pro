import { useEffect, useState } from 'react';
import { Receipt } from 'lucide-react';
import { getDbBridge } from '../../services/dbBridge';
import type { SearchOption } from './goToOptions';
import type { Voucher, VoucherType, AppView } from '../../types';

interface RawSearchHit {
  kind: 'ledger' | 'stock_item' | 'voucher';
  ref_id: string;
  title: string;
  subtitle: string;
}

export function useGlobalFtsSearch(params: {
  isOpen: boolean;
  query: string;
  vouchers: Voucher[];
  openVoucherModal: (type: VoucherType, voucher?: Voucher) => void;
  openTab?: (view: AppView, customTitle?: string, metadata?: any) => void;
  setActiveView: (view: AppView) => void;
  closeModal: () => void;
}): SearchOption[] {
  const { isOpen, query, vouchers, openVoucherModal, openTab, setActiveView, closeModal } = params;
  const [hits, setHits] = useState<RawSearchHit[]>([]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!isOpen || trimmed.length < 2) {
      setHits([]);
      return;
    }
    const bridge = getDbBridge();
    if (!bridge?.query) {
      setHits([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      bridge
        .query('search:global', { query: trimmed, limit: 10 })
        .then((rows: RawSearchHit[]) => {
          if (!cancelled && Array.isArray(rows)) {
            setHits(rows.filter((r) => r.kind === 'voucher'));
          }
        })
        .catch(() => {
          if (!cancelled) setHits([]);
        });
    }, 100);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, query]);

  return hits.map((h) => ({
    id: `fts_v_${h.ref_id}`,
    category: 'Voucher' as const,
    title: h.title,
    subtitle: h.subtitle,
    searchText: `${h.title} ${h.subtitle}`,
    icon: Receipt,
    action: () => {
      const matched = vouchers.find((v) => v.id === h.ref_id);
      if (matched) {
        openVoucherModal(matched.voucherType, matched);
      } else if (openTab) {
        openTab('daybook', 'Day Book', { filterTerm: h.title.split('#')[1]?.split(' ')[0] || query.trim() });
      } else {
        setActiveView('daybook');
      }
      closeModal();
    }
  }));
}
