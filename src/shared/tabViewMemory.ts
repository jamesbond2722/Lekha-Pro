/**
 * Per-tab ephemeral UI memory (cursor row, expanded groups, scroll position)
 * stored strictly in memory — never in localStorage (AGENTS.md Rule 8).
 */
const memoryStore = new Map<string, Map<string, unknown>>();

export function getTabMemory<T>(tabId: string | undefined, key: string, fallback: T): T {
  if (!tabId) return fallback;
  const tabMap = memoryStore.get(tabId);
  if (!tabMap || !tabMap.has(key)) return fallback;
  return tabMap.get(key) as T;
}

export function setTabMemory<T>(tabId: string | undefined, key: string, value: T): void {
  if (!tabId) return;
  let tabMap = memoryStore.get(tabId);
  if (!tabMap) {
    tabMap = new Map<string, unknown>();
    memoryStore.set(tabId, tabMap);
  }
  tabMap.set(key, value);
}

export function clearTabMemory(tabId?: string): void {
  if (tabId) memoryStore.delete(tabId);
  else memoryStore.clear();
}
