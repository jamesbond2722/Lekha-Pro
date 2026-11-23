import { FullBackupData } from '../../../src/types';
import { 
  DEFAULT_COMPANY, 
  DEFAULT_GROUPS, 
  DEFAULT_UNITS, 
  DEFAULT_STOCK_ITEMS, 
  DEFAULT_PLUGIN_SETTINGS 
} from './seedMasters';
import { DEFAULT_LEDGERS } from './seedLedgers';
import { DEFAULT_VOUCHERS } from './seedVouchers';

// Re-export all seed entities
export { 
  DEFAULT_COMPANY, 
  DEFAULT_GROUPS, 
  DEFAULT_UNITS, 
  DEFAULT_STOCK_ITEMS, 
  DEFAULT_PLUGIN_SETTINGS, 
  DEFAULT_LEDGERS, 
  DEFAULT_VOUCHERS 
};

export function getInitialBackupData(): FullBackupData {
  return {
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    companies: [DEFAULT_COMPANY],
    groups: DEFAULT_GROUPS,
    ledgers: DEFAULT_LEDGERS,
    units: DEFAULT_UNITS,
    stockItems: DEFAULT_STOCK_ITEMS,
    vouchers: DEFAULT_VOUCHERS,
    pluginSettings: DEFAULT_PLUGIN_SETTINGS,
    auditLogs: [
      {
        id: 'log_seed_1',
        companyId: DEFAULT_COMPANY.id,
        timestamp: new Date().toISOString(),
        action: 'CREATE',
        entityType: 'COMPANY',
        entityName: DEFAULT_COMPANY.name,
        details: 'Initial system seed with Indian Chart of Accounts and GST'
      }
    ]
  };
}
