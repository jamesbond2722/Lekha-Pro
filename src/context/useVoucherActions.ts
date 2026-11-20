import { FullBackupData, Voucher, AuditLog, Company } from '../types';
import { generateId } from '../utils/formatters';
import { syncVoucherToDb, syncCancelVoucherToDb } from './dbSync';

export function useVoucherActions(
  data: FullBackupData | null,
  setData: (data: FullBackupData) => void,
  activeCompany: Company | undefined,
  closeVoucherModal: () => void
) {
  const saveVoucher = async (vch: Voucher) => {
    if (!data) return;

    // 1. Sync through engine to SQLite (Rule 7)
    await syncVoucherToDb(vch);

    // 2. Refresh local state
    const existingIndex = data.vouchers.findIndex(v => v.id === vch.id);
    let updatedVouchers: Voucher[];

    if (existingIndex >= 0) {
      updatedVouchers = [...data.vouchers];
      updatedVouchers[existingIndex] = vch;
    } else {
      updatedVouchers = [vch, ...data.vouchers];
    }

    const updatedStockItems = [...data.stockItems];
    if (vch.stockEntries && vch.stockEntries.length > 0) {
      for (const se of vch.stockEntries) {
        const itemIdx = updatedStockItems.findIndex(i => i.id === se.itemId);
        if (itemIdx >= 0) {
          const item = { ...updatedStockItems[itemIdx] };
          if (vch.voucherType === 'Sales') {
            item.currentQty = Math.max(0, item.currentQty - se.qty);
          } else if (vch.voucherType === 'Purchase') {
            item.currentQty = item.currentQty + se.qty;
          }
          updatedStockItems[itemIdx] = item;
        }
      }
    }

    const log: AuditLog = {
      id: generateId('log'),
      companyId: activeCompany?.id || '',
      timestamp: new Date().toISOString(),
      action: existingIndex >= 0 ? 'UPDATE' : 'CREATE',
      entityType: 'VOUCHER',
      entityName: `${vch.voucherType} ${vch.voucherNumber}`,
      details: `${vch.voucherType} for ${vch.totalAmountPaise / 100} to ${vch.partyName || 'Ledgers'}`
    };

    setData({
      ...data,
      vouchers: updatedVouchers,
      stockItems: updatedStockItems,
      auditLogs: [log, ...data.auditLogs]
    });

    closeVoucherModal();
  };

  const deleteVoucher = async (id: string) => {
    if (!data) return;
    const vch = data.vouchers.find(v => v.id === id);

    // Cancel in SQLite (Rule 6)
    await syncCancelVoucherToDb(id, 'User cancelled voucher');

    const updatedVouchers = data.vouchers.filter(v => v.id !== id);
    const log: AuditLog = {
      id: generateId('log'),
      companyId: activeCompany?.id || '',
      timestamp: new Date().toISOString(),
      action: 'DELETE',
      entityType: 'VOUCHER',
      entityName: vch ? `${vch.voucherType} ${vch.voucherNumber}` : id,
      details: 'Voucher cancelled'
    };

    setData({
      ...data,
      vouchers: updatedVouchers,
      auditLogs: [log, ...data.auditLogs]
    });
  };

  return {
    saveVoucher,
    deleteVoucher
  };
}
