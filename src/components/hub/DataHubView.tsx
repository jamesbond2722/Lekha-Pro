import React from 'react';
import { useApp } from '../../context/AppContext';
import { HubScreen } from './HubScreen';
import { DATA_HUB_CONFIG } from './dataHubConfig';
import { renderAdminHubTarget } from './adminHubRenderer';
import { makeOpenTabOnPick } from './openTabOnPick';

export const DataHubView: React.FC = () => {
  const { openTab } = useApp();
  return <HubScreen config={DATA_HUB_CONFIG} renderTarget={renderAdminHubTarget} onActivate={makeOpenTabOnPick(openTab)} />;
};
