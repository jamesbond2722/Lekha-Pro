import { getDbBridge } from '../../services/dbBridge';

export interface FailedVoiceCommandEntry {
  at: string;
  heardText: string;
  reason: string;
}

const PREF_KEY = 'voice.failedCommandLog';
const MAX_ENTRIES = 50;

export async function loadFailedVoiceCommands(): Promise<FailedVoiceCommandEntry[]> {
  const bridge = getDbBridge();
  if (!bridge?.getCompanyPrefs) return [];
  try {
    const res = await bridge.getCompanyPrefs();
    const raw = res?.prefs?.[PREF_KEY];
    return Array.isArray(raw) ? (raw as FailedVoiceCommandEntry[]) : [];
  } catch (err) {
    console.warn('[failedCommandLog] Could not load failed voice commands:', err instanceof Error ? err.message : String(err));
    return [];
  }
}

/** Logs failed text commands locally (NEVER audio) so phrases can be tuned. */
export async function recordFailedVoiceCommand(heardText: string, reason: string): Promise<void> {
  const bridge = getDbBridge();
  if (!bridge?.setCompanyPrefs) return;
  const cleanText = heardText.trim();
  if (!cleanText) return;
  try {
    const existing = await loadFailedVoiceCommands();
    const next: FailedVoiceCommandEntry[] = [
      { at: new Date().toISOString(), heardText: cleanText, reason },
      ...existing,
    ].slice(0, MAX_ENTRIES);
    await bridge.setCompanyPrefs({ [PREF_KEY]: next });
  } catch (err) {
    console.warn('[failedCommandLog] Could not save failed command log:', err instanceof Error ? err.message : String(err));
  }
}
