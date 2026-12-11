import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { statutoryService, StatutoryServiceError } from '../src/services/statutoryService';
import { pluginService, PluginServiceError } from '../src/services/pluginService';
import {
  analyzeScannedDocument,
  executeVoiceQuery,
  fetchScanHistory,
  fetchVoiceContext,
  markScanPosted,
  saveScanSupplierTemplate,
} from '../src/services/scanAndVoiceService';

const query = vi.fn();

beforeEach(() => {
  query.mockReset();
  query.mockResolvedValue({ ok: true });
  vi.stubGlobal('window', { lekhaDb: { query } });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('statutoryService sends the right query name and ONE params object', () => {
  const source = { kind: 'inline' } as never;
  const options = { dryRun: true } as never;
  const cases: Array<[string, () => Promise<unknown>, string, unknown]> = [
    ['hsnSearch', () => statutoryService.hsnSearch('steel', 5), 'hsnSearch', { q: 'steel', limit: 5 }],
    ['hsnGetByCode', () => statutoryService.hsnGetByCode('7208'), 'hsnGetByCode', { code: '7208' }],
    ['hsnUpsertMany', () => statutoryService.hsnUpsertMany([{ code: '1' }], true), 'hsnUpsertMany', { records: [{ code: '1' }], force: true }],
    ['hsnMarkOverride', () => statutoryService.hsnMarkOverride('7208', 'mine'), 'hsnMarkOverride', { code: '7208', notes: 'mine' }],
    ['statutoryPackPreview', () => statutoryService.statutoryPackPreview(source, options), 'statutoryPackPreview', { source, options }],
    ['statutoryPackCommit', () => statutoryService.statutoryPackCommit(source, options), 'statutoryPackCommit', { source, options }],
    ['statutoryPackHistory', () => statutoryService.statutoryPackHistory('hsn', 20), 'statutoryPackHistory', { packKind: 'hsn', limit: 20 }],
  ];
  it.each(cases)('%s', async (_n, call, name, params) => {
    await call();
    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith(name, params);
  });

  it('wraps a bridge failure in StatutoryServiceError', async () => {
    query.mockRejectedValue(new Error('boom'));
    await expect(statutoryService.hsnSearch('x')).rejects.toMatchObject({
      name: 'StatutoryServiceError', kind: 'hsnSearch', message: 'boom',
    });
  });

  it('says "Database is not ready" when the bridge is missing', async () => {
    vi.stubGlobal('window', {});
    await expect(statutoryService.hsnSearch('x')).rejects.toThrow('Database is not ready');
  });

  it('the four unbuilt methods fail clearly and never reach the database', async () => {
    const calls = [
      () => statutoryService.bulkApplyHsn([]),
      () => statutoryService.loadBulkHsnRows(),
      () => statutoryService.loadTdsTcsOverrides('TDS'),
      () => statutoryService.saveTdsTcsOverride('TDS', '194C', {}),
    ];
    for (const c of calls) {
      await expect(c()).rejects.toBeInstanceOf(StatutoryServiceError);
      await expect(c()).rejects.toThrow('This feature is not available yet');
    }
    expect(query).not.toHaveBeenCalled();
  });
});

describe('pluginService sends the right query name and ONE params object', () => {
  const args = { kind: 'scaffold', userIdea: 'x' };
  const cases: Array<[string, () => Promise<unknown>, string, unknown]> = [
    ['list', () => pluginService.list(), 'pluginList', undefined],
    ['validate', () => pluginService.validate('{}'), 'pluginValidate', { rawPayload: '{}' }],
    ['install', () => pluginService.install('{}'), 'pluginInstall', { rawPayload: '{}' }],
    ['uninstall', () => pluginService.uninstall('p1'), 'pluginUninstall', { pluginId: 'p1' }],
    ['toggle', () => pluginService.toggle('p1', false), 'pluginToggle', { pluginId: 'p1', isEnabled: false }],
    ['run', () => pluginService.run('p1', { a: 1 }), 'pluginRun', { pluginId: 'p1', parameters: { a: 1 } }],
    ['runHistory', () => pluginService.runHistory('p1', 10), 'pluginRunHistory', { pluginId: 'p1', limit: 10 }],
    ['buildPrompt', () => pluginService.buildPrompt(args), 'pluginBuildPrompt', args],
    ['savePrompt', () => pluginService.savePrompt('text', 'extend', 'p1'), 'pluginSavePrompt', { pluginId: 'p1', promptText: 'text', kind: 'extend' }],
  ];
  it.each(cases)('%s', async (_n, call, name, params) => {
    await call();
    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith(name, params);
  });

  it('wraps a bridge failure in PluginServiceError', async () => {
    query.mockRejectedValue(new Error('boom'));
    await expect(pluginService.list()).rejects.toBeInstanceOf(PluginServiceError);
  });
});

describe('scanAndVoiceService works with the unwrapped bridge', () => {
  it('returns the data itself and uses the scan:/voice: names', async () => {
    query.mockResolvedValue([{ id: 's1' }]);
    expect(await fetchScanHistory()).toEqual([{ id: 's1' }]);
    expect(query).toHaveBeenLastCalledWith('scan:list', undefined);

    await analyzeScannedDocument('a.pdf', {} as never, '10-12-2026');
    expect(query).toHaveBeenLastCalledWith('scan:analyze', { fileName: 'a.pdf', doc: {}, today: '10-12-2026' });
    await markScanPosted('s1', 'v1');
    expect(query).toHaveBeenLastCalledWith('scan:markPosted', { scanId: 's1', voucherId: 'v1' });
    await saveScanSupplierTemplate('k', { a: 1 }, { a: 2 });
    expect(query).toHaveBeenLastCalledWith('scan:saveTemplate', { supplierKey: 'k', original: { a: 1 }, corrected: { a: 2 } });
    await fetchVoiceContext('10-12-2026');
    expect(query).toHaveBeenLastCalledWith('voice:context', { today: '10-12-2026' });
    await executeVoiceQuery({ intent: 'balance' });
    expect(query).toHaveBeenLastCalledWith('voice:query', { intent: 'balance' });
  });

  it('shows the real error when the bridge throws', async () => {
    query.mockRejectedValue(new Error('no such table: scans'));
    await expect(fetchScanHistory()).rejects.toThrow('no such table: scans');
  });
});
