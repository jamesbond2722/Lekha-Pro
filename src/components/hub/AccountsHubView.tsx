import React from 'react';
import { useApp } from '../../context/AppContext';
import { HubScreen } from './HubScreen';
import { ACCOUNTS_HUB_CONFIG } from './accountsHubConfig';
import { renderAdminHubTarget } from './adminHubRenderer';
import { makeOpenTabOnPick } from './openTabOnPick';

export const AccountsHubView: React.FC = () => {
  const { openTab } = useApp();
  return <HubScreen config={ACCOUNTS_HUB_CONFIG} renderTarget={renderAdminHubTarget} onActivate={makeOpenTabOnPick(openTab)} />;
};
