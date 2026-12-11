import { getDbBridge } from '../../services/dbBridge';

export type WhisperModelSetting = 'base' | 'small' | 'large-v3-turbo';
export type WhisperLangSetting = 'en' | 'hi' | 'kn' | 'auto';

export interface VoiceAssistantPrefs {
  model: WhisperModelSetting;
  language: WhisperLangSetting;
  readAloud: boolean;
}

export const DEFAULT_VOICE_PREFS: VoiceAssistantPrefs = {
  model: 'base',
  language: 'en',
  readAloud: false,
};

export async function loadVoicePrefs(): Promise<VoiceAssistantPrefs> {
  const bridge = getDbBridge();
  if (!bridge?.getCompanyPrefs) return { ...DEFAULT_VOICE_PREFS };
  try {
    const res = await bridge.getCompanyPrefs();
    const prefs = (res?.prefs || {}) as Record<string, unknown>;
    const model: WhisperModelSetting = prefs['voice.whisperModel'] === 'small' ? 'small' : 'base';
    const rawLang = prefs['voice.whisperLang'];
    const language: WhisperLangSetting = rawLang === 'hi' || rawLang === 'auto' ? rawLang : 'en';
    const readAloud = prefs['voice.readAloud'] === true;
    return { model, language, readAloud };
  } catch {
    return { ...DEFAULT_VOICE_PREFS };
  }
}

export async function saveVoicePrefs(patch: Partial<VoiceAssistantPrefs>): Promise<void> {
  const bridge = getDbBridge();
  if (!bridge?.setCompanyPrefs) return;
  const payload: Record<string, unknown> = {};
  if (patch.model !== undefined) payload['voice.whisperModel'] = patch.model;
  if (patch.language !== undefined) payload['voice.whisperLang'] = patch.language;
  if (patch.readAloud !== undefined) payload['voice.readAloud'] = patch.readAloud;
  await bridge.setCompanyPrefs(payload);
}

export function speakOfflineAnswer(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-IN';
    utter.rate = 1.0;
    window.speechSynthesis.speak(utter);
  } catch (err) {
    console.warn('[voicePrefs] Offline speech synthesis unavailable:', err instanceof Error ? err.message : String(err));
  }
}
