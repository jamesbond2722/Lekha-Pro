import React from 'react';
import type { AppView } from '../../types';
import { HubScreen } from './HubScreen';
import { STOCK_HUB_CONFIG } from './stockHubConfig';
import type { ResolvedHubEntry } from './hubTypes';
import { StockSummaryView } from '../reports/StockSummaryView';
import { AdvancedInventoryView } from '../inventory/AdvancedInventoryView';
import { VoucherTypeRegisterSection } from './VoucherTypeRegisterSection';

/** Screens a hub entry of kind "view" may show. A config pointing elsewhere is caught by a test. */
export const HUB_VIEW_RENDERERS: Partial<Record<AppView, () => React.ReactNode>> = {
  stockSummary: () => <StockSummaryView />
};

function renderStockTarget({ entry }: ResolvedHubEntry): React.ReactNode {
  const t = entry.target;
  if (t.kind === 'view') {
    const draw = HUB_VIEW_RENDERERS[t.view];
    return draw ? draw() : <div role="alert" className="p-4 text-xs text-danger">This section has no screen wired to it: {t.view}</div>;
  }
  if (t.kind === 'inventoryTab') return <AdvancedInventoryView forcedTab={t.tab} embedded />;
  if (t.kind === 'voucherRegister') return <VoucherTypeRegisterSection types={t.types} />;
  return <div role="alert" className="p-4 text-xs text-danger">This section has no screen wired to it: {entry.label}</div>;
}

export const StockHubView: React.FC = () => <HubScreen config={STOCK_HUB_CONFIG} renderTarget={renderStockTarget} />;
