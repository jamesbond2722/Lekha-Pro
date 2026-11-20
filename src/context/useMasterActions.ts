import React from 'react';
import { 
  FullBackupData, 
  Company, 
  Ledger, 
  AccountGroup, 
  StockGroup, 
  StockItem, 
  AuditLog 
} from '../types';
import { generateId } from '../utils/formatters';
import { getLekhaDb } from '../services/storage';
import { 
  syncLedgerToDb, 
  syncDeleteLedgerFromDb,
  syncDeleteGroupFromDb,
  syncStockItemToDb, 
  syncDeleteStockItemFromDb,
  syncStockGroupToDb,
  syncDeleteStockGroupFromDb 
} from './dbSync';

export function useMasterActions(
  data: FullBackupData,
  setData: React.Dispatch<React.SetStateAction<FullBackupData>>,
  activeCompany: Company | null,
  closeMasterModal: () => void
) {
  const saveLedger = async (ledger: Ledger) => {
    if (!data) return;
    await syncLedgerToDb(ledger);

    const existingIndex = data.ledgers.findIndex(l => l.id === ledger.id);
    let updatedLedgers: Ledger[];

    if (existingIndex >= 0) {
      updatedLedgers = [...data.ledgers];
      updatedLedgers[existingIndex] = ledger;
    } else {
      updatedLedgers = [...data.ledgers, ledger];
    }

    const log: AuditLog = {
      id: generateId('log'),
      companyId: activeCompany?.id || '',
      timestamp: new Date().toISOString(),
      action: existingIndex >= 0 ? 'UPDATE' : 'CREATE',
      entityType: 'LEDGER',
      entityName: ledger.name,
      details: `Group: ${ledger.groupName}, Opening: ${ledger.openingBalancePaise}`
    };

    setData({
      ...data,
      ledgers: updatedLedgers,
      auditLogs: [log, ...data.auditLogs]
    });

    closeMasterModal();
  };

  const deleteLedger = async (id: string) => {
    if (!data) return;
    await syncDeleteLedgerFromDb(id);
    setData({
      ...data,
      ledgers: data.ledgers.filter(l => l.id !== id)
    });
  };

  const saveGroup = async (group: AccountGroup) => {
    if (!data) return;
    const db = getLekhaDb();
    if (db) {
      const existing = await db.query('group:getById', { id: group.id });
      const queryName = existing ? 'group:update' : 'group:insert';
      await db.query(queryName, {
        id: group.id,
        name: group.name,
        parent_group_id: group.parentGroupId || null,
        nature: group.nature,
        affects_gross_profit: group.affectsGrossProfit,
        fs_line_code: group.fsLineCode || null,
        maturity_class: group.maturityClass || 'NA'
      });
    }

    const existingIndex = data.groups.findIndex(g => g.id === group.id);
    let updatedGroups: AccountGroup[];
    if (existingIndex >= 0) {
      updatedGroups = [...data.groups];
      updatedGroups[existingIndex] = group;
    } else {
      updatedGroups = [...data.groups, group];
    }
    setData({
      ...data,
      groups: updatedGroups
    });
    closeMasterModal();
  };

  const deleteGroup = async (id: string) => {
    if (!data) return;
    await syncDeleteGroupFromDb(id);
    setData({
      ...data,
      groups: data.groups.filter(g => g.id !== id)
    });
  };

  const saveStockItem = async (item: StockItem) => {
    if (!data) return;
    await syncStockItemToDb(item);

    const existingIndex = data.stockItems.findIndex(i => i.id === item.id);
    let updatedItems: StockItem[];

    if (existingIndex >= 0) {
      updatedItems = [...data.stockItems];
      updatedItems[existingIndex] = item;
    } else {
      updatedItems = [...data.stockItems, item];
    }

    const log: AuditLog = {
      id: generateId('log'),
      companyId: activeCompany?.id || '',
      timestamp: new Date().toISOString(),
      action: existingIndex >= 0 ? 'UPDATE' : 'CREATE',
      entityType: 'STOCK_ITEM',
      entityName: item.name,
      details: `HSN: ${item.hsnCode}, GST: ${item.gstRatePercent}%`
    };

    setData({
      ...data,
      stockItems: updatedItems,
      auditLogs: [log, ...data.auditLogs]
    });

    closeMasterModal();
  };

  const deleteStockItem = async (id: string) => {
    if (!data) return;
    await syncDeleteStockItemFromDb(id);
    setData({
      ...data,
      stockItems: data.stockItems.filter(s => s.id !== id)
    });
  };

  const saveStockGroup = async (group: StockGroup) => {
    if (!data) return;
    await syncStockGroupToDb(group);
    const existingIndex = (data.stockGroups || []).findIndex(g => g.id === group.id);
    let updatedGroups: StockGroup[];
    if (existingIndex >= 0) {
      updatedGroups = [...(data.stockGroups || [])];
      updatedGroups[existingIndex] = group;
    } else {
      updatedGroups = [...(data.stockGroups || []), group];
    }
    setData({
      ...data,
      stockGroups: updatedGroups
    });
    closeMasterModal();
  };

  const deleteStockGroup = async (id: string) => {
    if (!data) return;
    await syncDeleteStockGroupFromDb(id);
    setData({
      ...data,
      stockGroups: (data.stockGroups || []).filter(g => g.id !== id)
    });
  };

  return {
    saveLedger,
    deleteLedger,
    saveGroup,
    deleteGroup,
    saveStockItem,
    deleteStockItem,
    saveStockGroup,
    deleteStockGroup
  };
}
