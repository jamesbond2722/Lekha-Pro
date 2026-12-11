import React from 'react';
import { HubScreen } from './HubScreen';
import { SALES_HUB_CONFIG } from './salesHubConfig';
import { renderTradeHubTarget } from './tradeHubRenderer';

export const SalesHubView: React.FC = () => <HubScreen config={SALES_HUB_CONFIG} renderTarget={renderTradeHubTarget} />;
