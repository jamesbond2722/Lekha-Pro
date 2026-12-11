import { getDbBridge } from './dbBridge';

export interface SavedCompanyPeriod {
  currentDate?: string;
  periodFrom?: string | null;
  periodTo?: string | null;
}

const KEY_PREFIX = 'companyPeriod::';

export function periodSettingKey(companyKey: string): string {
  return `${KEY_PREFIX}${companyKey.trim().toLowerCase()}`;
}

export async function loadCompanyPeriod(companyKey: string): Promise<SavedCompanyPeriod | null> {
  if (!companyKey) return null;
  try {
    const db = getDbBridge();
    if (!db?.getAppSettings) return null;
    const res = await db.getAppSettings();
    const raw = res?.settings?.[periodSettingKey(companyKey)];
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedCompanyPeriod;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      currentDate: typeof parsed.currentDate === 'string' ? parsed.currentDate : undefined,
      periodFrom: typeof parsed.periodFrom === 'string' ? parsed.periodFrom : null,
      periodTo: typeof parsed.periodTo === 'string' ? parsed.periodTo : null
    };
  } catch {
    return null;
  }
}

export async function saveCompanyPeriod(
  companyKey: string,
  state: SavedCompanyPeriod
): Promise<void> {
  if (!companyKey) return;
  try {
    const db = getDbBridge();
    if (!db?.setAppSetting) return;
    const payload: SavedCompanyPeriod = {
      currentDate: state.currentDate,
      periodFrom: state.periodFrom || null,
      periodTo: state.periodTo || null
    };
    await db.setAppSetting(periodSettingKey(companyKey), JSON.stringify(payload));
  } catch {
    // Non-fatal: active session state still works in memory.
  }
}
