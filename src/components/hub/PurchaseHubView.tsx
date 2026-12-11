import React from 'react';
import { HubScreen } from './HubScreen';
import { PURCHASE_HUB_CONFIG } from './purchaseHubConfig';
import { renderTradeHubTarget } from './tradeHubRenderer';

export const PurchaseHubView: React.FC = () => <HubScreen config={PURCHASE_HUB_CONFIG} renderTarget={renderTradeHubTarget} />;
