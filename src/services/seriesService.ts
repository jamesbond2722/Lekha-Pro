/**
 * LekhaPro: Frontend Voucher Series Service
 * Rule: Strictly < 300 lines.
 */

export interface VoucherSeries {
  id: string;
  voucher_type: string;
  name: string;
  prefix: string;
  suffix: string;
  start_no: number;
  current_no: number;
  width: number;
  fy_id: string | null;
  method: 'auto' | 'manual' | 'none';
  restart: 'yearly' | 'never';
  is_default: number;
  created_at?: string;
  updated_at?: string;
}

export async function fetchAllVoucherSeries(): Promise<VoucherSeries[]> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    try {
      const res = await win.db.query('series:getAll');
      return res || [];
    } catch (err) {
      console.error('Failed to fetch voucher series:', err);
    }
  }
  return [];
}

export async function fetchVoucherSeriesById(id: string): Promise<VoucherSeries | null> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    return await win.db.query('series:getById', { id });
  }
  return null;
}

export async function saveVoucherSeries(series: Partial<VoucherSeries>): Promise<VoucherSeries | null> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    return await win.db.query('series:save', series);
  }
  return null;
}
