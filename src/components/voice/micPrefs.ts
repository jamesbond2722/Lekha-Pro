import { getDbBridge } from '../../services/dbBridge';

export const MIC_SETTING_KEY = 'voice.micDeviceId';

export function readSettingValue(res: unknown, key: string): string {
  if (res === null || res === undefined) return '';
  if (typeof res === 'object' && (res as { success?: unknown }).success === false) {
    throw new Error(String((res as { error?: unknown }).error || 'The settings could not be read.'));
  }
  const body = res as Record<string, unknown>;
  const holder = (body.prefs ?? body.settings ?? body.data ?? body) as unknown;
  if (Array.isArray(holder)) {
    const row = holder.find((r) => r && typeof r === 'object' && (r as { key?: unknown }).key === key) as { value?: unknown } | undefined;
    return row && typeof row.value === 'string' ? row.value : '';
  }
  if (holder && typeof holder === 'object') {
    const v = (holder as Record<string, unknown>)[key];
    return typeof v === 'string' ? v : '';
  }
  return '';
}

export async function loadMicChoice(): Promise<string> {
  const bridge = getDbBridge();
  if (bridge?.getCompanyPrefs) {
    return readSettingValue(await bridge.getCompanyPrefs(), MIC_SETTING_KEY);
  }
  throw new Error('The company preferences bridge is not available.');
}

export async function saveMicChoice(deviceId: string): Promise<void> {
  const bridge = getDbBridge();
  if (!bridge?.setCompanyPrefs) {
    throw new Error('The company preferences bridge is not available.');
  }
  const res = await bridge.setCompanyPrefs({ [MIC_SETTING_KEY]: deviceId });
  if (res && typeof res === 'object' && (res as { success?: unknown }).success === false) {
    throw new Error(String((res as { error?: unknown }).error || 'The microphone choice could not be saved.'));
  }
}
