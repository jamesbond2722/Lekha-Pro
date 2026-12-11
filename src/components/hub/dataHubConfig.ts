import { Database, Upload, Puzzle, Mic, Settings, History, CalendarCheck, Activity } from 'lucide-react';
import type { HubConfig } from './hubTypes';

/** The Data and Settings Hub. */
export const DATA_HUB_CONFIG: HubConfig = {
  id: 'dataHub',
  view: 'dataHub',
  title: 'Data and Settings Hub',
  defaultSection: 'backup',
  entries: [
    { id: 'backup', label: 'Backup and Restore', icon: Database, target: { kind: 'view', view: 'backupRestore' }, releaseView: 'backupRestore' },
    { id: 'migration', label: 'Import and Migration', icon: Upload, target: { kind: 'view', view: 'xmlMigration' }, releaseView: 'xmlMigration' },
    { id: 'plugins', label: 'AI Plugin Studio', icon: Puzzle, target: { kind: 'openTab', view: 'plugins', title: 'AI Plugin Studio' }, releaseView: 'plugins' },
    { id: 'voice', label: 'Voice and Quick Entry (AI)', icon: Mic, target: { kind: 'view', view: 'voiceAssistant' }, releaseView: 'voiceAssistant' },
    { id: 'editLog', label: 'Edit Log', icon: History, target: { kind: 'openTab', view: 'editLog', title: 'Edit Log' }, releaseView: 'editLog' },
    { id: 'yearEnd', label: 'Year-End Closing', icon: CalendarCheck, target: { kind: 'openTab', view: 'yearEndClosing', title: 'Year-End Closing' }, releaseView: 'yearEndClosing' },
    { id: 'systemCheck', label: 'System Check', icon: Activity, target: { kind: 'openTab', view: 'systemCheck', title: 'System Check' }, releaseView: 'systemCheck' },
    { id: 'settings', label: 'Settings', icon: Settings, target: { kind: 'openTab', view: 'configure', title: 'Settings' }, releaseView: 'configure' }
  ]
};
