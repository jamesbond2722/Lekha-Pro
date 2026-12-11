import React from 'react';
import { 
  FullBackupData, 
  Company, 
  Ledger, 
  AccountGroup, 
  StockGroup, 
  StockCategory,
  Godown,
  Unit,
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
  syncDeleteStockGroupFromDb,
  syncCategoryToDb,
  syncDeleteCategoryFromDb,
  syncUnitToDb,
  syncDeleteUnitFromDb,
  syncGodownToDb,
  syncDeleteGodownFromDb,
  syncItemGodownBalances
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
    const updatedLedgers = existingIndex >= 0 
      ? data.ledgers.map(l => l.id === ledger.id ? ledger : l) 
      : [...data.ledgers, ledger];

    const log: AuditLog = {
      id: generateId('log'),
      companyId: activeCompany?.id || '',
      timestamp: new Date().toISOString(),
      action: existingIndex >= 0 ? 'UPDATE' : 'CREATE',
      entityType: 'LEDGER',
      entityName: ledger.name,
      details: `Group: ${ledger.groupName}, Opening: ${ledger.openingBalancePaise}`
    };

    setData({ ...data, ledgers: updatedLedgers, auditLogs: [log, ...data.auditLogs] });
    closeMasterModal();
  };

  const deleteLedger = async (id: string) => {
    if (!data) return;
    await syncDeleteLedgerFromDb(id);
    setData({ ...data, ledgers: data.ledgers.filter(l => l.id !== id) });
  };

  const saveGroup = async (group: AccountGroup) => {
    if (!data) return;
    const db = getLekhaDb();
    if (db) {
      const existing = await db.query('group:getById', { id: group.id });
      await db.query(existing ? 'group:update' : 'group:insert', {
        id: group.id,
        name: group.name,
        local_name: group.localName || null,
        alias: group.alias || null,
        parent_group_id: group.parentGroupId || null,
        nature: group.nature,
        affects_gross_profit: group.affectsGrossProfit,
        behaves_like_subledger: Boolean(group.behavesLikeSubledger),
        nett_debit_credit: Boolean(group.nettDebitCredit),
        fs_line_code: group.fsLineCode || null,
        maturity_class: group.maturityClass || 'NA'
      });
    }

    const existingIndex = data.groups.findIndex(g => g.id === group.id);
    const updatedGroups = existingIndex >= 0 
      ? data.groups.map(g => g.id === group.id ? group : g) 
      : [...data.groups, group];
    setData({ ...data, groups: updatedGroups });
    closeMasterModal();
  };

  const deleteGroup = async (id: string) => {
    if (!data) return;
    await syncDeleteGroupFromDb(id);
    setData({ ...data, groups: data.groups.filter(g => g.id !== id) });
  };

  const saveStockItem = async (item: StockItem) => {
    if (!data) return;
    await syncStockItemToDb(item);

    const existingIndex = data.stockItems.findIndex(i => i.id === item.id);
    const updatedItems = existingIndex >= 0 
      ? data.stockItems.map(i => i.id === item.id ? item : i) 
      : [...data.stockItems, item];

    const log: AuditLog = {
      id: generateId('log'),
      companyId: activeCompany?.id || '',
      timestamp: new Date().toISOString(),
      action: existingIndex >= 0 ? 'UPDATE' : 'CREATE',
      entityType: 'STOCK_ITEM',
      entityName: item.name,
      details: `HSN: ${item.hsnCode}, GST: ${item.gstRatePercent}%`
    };

    setData({ ...data, stockItems: updatedItems, auditLogs: [log, ...data.auditLogs] });
    closeMasterModal();
  };

  const deleteStockItem = async (id: string) => {
    if (!data) return;
    await syncDeleteStockItemFromDb(id);
    setData({ ...data, stockItems: data.stockItems.filter(s => s.id !== id) });
  };

  const saveStockGroup = async (group: StockGroup) => {
    if (!data) return;
    await syncStockGroupToDb(group);
    const existingIndex = (data.stockGroups || []).findIndex(g => g.id === group.id);
    const updatedGroups = existingIndex >= 0 
      ? (data.stockGroups || []).map(g => g.id === group.id ? group : g) 
      : [...(data.stockGroups || []), group];
    setData({ ...data, stockGroups: updatedGroups });
    closeMasterModal();
  };

  const deleteStockGroup = async (id: string) => {
    if (!data) return;
    await syncDeleteStockGroupFromDb(id);
    setData({ ...data, stockGroups: (data.stockGroups || []).filter(g => g.id !== id) });
  };

  const saveCategory = async (cat: StockCategory) => {
    if (!data) return;
    await syncCategoryToDb(cat);
    const existingIndex = (data.categories || []).findIndex(c => c.id === cat.id);
    const updated = existingIndex >= 0 
      ? (data.categories || []).map(c => c.id === cat.id ? cat : c) 
      : [...(data.categories || []), cat];
    setData({ ...data, categories: updated });
    closeMasterModal();
  };

  const deleteCategory = async (id: string) => {
    if (!data) return;
    await syncDeleteCategoryFromDb(id);
    setData({ ...data, categories: (data.categories || []).filter(c => c.id !== id) });
  };

  const saveUnit = async (unit: Unit) => {
    if (!data) return;
    await syncUnitToDb(unit);
    const existingIndex = data.units.findIndex(u => u.id === unit.id);
    const updated = existingIndex >= 0 
      ? data.units.map(u => u.id === unit.id ? unit : u) 
      : [...data.units, unit];
    setData({ ...data, units: updated });
    closeMasterModal();
  };

  const deleteUnit = async (id: string) => {
    if (!data) return;
    await syncDeleteUnitFromDb(id);
    setData({ ...data, units: data.units.filter(u => u.id !== id) });
  };

  const saveGodown = async (godown: Godown) => {
    if (!data) return;
    await syncGodownToDb(godown);
    const existingIndex = (data.godowns || []).findIndex(g => g.id === godown.id);
    const updated = existingIndex >= 0 
      ? (data.godowns || []).map(g => g.id === godown.id ? godown : g) 
      : [...(data.godowns || []), godown];
    setData({ ...data, godowns: updated });
    closeMasterModal();
  };

  const deleteGodown = async (id: string) => {
    if (!data) return;
    await syncDeleteGodownFromDb(id);
    setData({ ...data, godowns: (data.godowns || []).filter(g => g.id !== id) });
  };

  const saveItemGodownBalances = async (itemId: string, balances: any[]) => {
    if (!data) return;
    await syncItemGodownBalances(itemId, balances);
  };

  return {
    saveLedger,
    deleteLedger,
    saveGroup,
    deleteGroup,
    saveStockItem,
    deleteStockItem,
    saveStockGroup,
    deleteStockGroup,
    saveCategory,
    deleteCategory,
    saveUnit,
    deleteUnit,
    saveGodown,
    deleteGodown,
    saveItemGodownBalances
  };
}
