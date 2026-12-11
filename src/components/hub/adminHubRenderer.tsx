import React from 'react';
import type { AppView } from '../../types';
import type { ResolvedHubEntry } from './hubTypes';
import { HubOpenTabPane } from './HubOpenTabPane';
import { DayBookView } from '../reports/DayBookView';
import { PartnersView } from '../partners/PartnersView';
import { PartnersCapitalNote } from '../reports/PartnersCapitalNote';
import { StatutoryUpdatesContainer } from '../statutory/StatutoryUpdatesContainer';
import { BlockedItcRegisterContainer } from '../gst/BlockedItcRegisterContainer';
import { BackupRestoreView } from '../utilities/BackupRestoreView';
import { TallyMigrationView } from '../utilities/TallyMigrationView';
import { VoiceAssistantView } from '../voice/VoiceAssistantView';

/**
 * Screens a hub may show inside its right-hand pane. Only screens that never close, replace or rename
 * their own tab belong here. Anything else uses an 'openTab' target. A test checks both lists.
 */
export const EMBEDDED_HUB_VIEWS: Partial<Record<AppView, () => React.ReactNode>> = {
  partners: () => <PartnersView />,
  capitalNote: () => <PartnersCapitalNote />,
  statutoryUpdates: () => <StatutoryUpdatesContainer />,
  blockedItcRegister: () => <BlockedItcRegisterContainer />,
  backupRestore: () => <BackupRestoreView />,
  xmlMigration: () => <TallyMigrationView />,
  voiceAssistant: () => <VoiceAssistantView />
};

/** Draws the right-hand pane for the Accounts, Tax and Compliance, and Data and Settings hubs. */
export function renderAdminHubTarget({ entry }: ResolvedHubEntry): React.ReactNode {
  const t = entry.target;
  if (t.kind === 'dayBookType') return <DayBookView initialVoucherType={t.voucherType} embedded />;
  if (t.kind === 'openTab') return <HubOpenTabPane view={t.view} title={t.title} metadata={t.metadata} />;
  if (t.kind === 'view') {
    const draw = EMBEDDED_HUB_VIEWS[t.view];
    if (draw) return draw();
  }
  return <div role="alert" className="p-4 text-xs text-danger">This section has no screen wired to it: {entry.label}</div>;
}
