import React from 'react';
import { useApp } from '../../context/AppContext';
import { useEntityRegistry } from '../modals/wizardSteps/useEntityRegistry';
import { HubScreen } from './HubScreen';
import { TAX_HUB_CONFIG } from './taxHubConfig';
import { renderAdminHubTarget } from './adminHubRenderer';
import { makeOpenTabOnPick } from './openTabOnPick';

export const TaxHubView: React.FC = () => {
  const { openTab, activeCompany } = useApp();
  const { registry } = useEntityRegistry();
  // Same rule as the old sidebar: the registry says whether this entity type keeps partner records.
  const entityEntry = activeCompany?.entityType ? registry?.[activeCompany.entityType] : undefined;
  const hasPartners = entityEntry
    ? entityEntry.partnerRecords === true
    : activeCompany?.entityType === 'PARTNERSHIP' || activeCompany?.entityType === 'LLP';
  return (
    <HubScreen config={TAX_HUB_CONFIG} renderTarget={renderAdminHubTarget} onActivate={makeOpenTabOnPick(openTab)} hasPartners={hasPartners} />
  );
};
