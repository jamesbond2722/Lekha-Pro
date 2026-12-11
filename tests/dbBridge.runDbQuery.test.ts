import { afterEach, describe, expect, it, vi } from 'vitest';
import { runDbQuery } from '../src/services/dbBridge';

function installBridge(query: (name: string, params?: unknown) => Promise<unknown>) {
  vi.stubGlobal('window', { lekhaDb: { query } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('runDbQuery', () => {
  it('returns unwrapped data as is (what preload.cjs gives)', async () => {
    const query = vi.fn().mockResolvedValue([{ id: 'a' }]);
    installBridge(query);
    const out = await runDbQuery<Array<{ id: string }>>('scan:list');
    expect(out).toEqual([{ id: 'a' }]);
    expect(query).toHaveBeenCalledWith('scan:list', undefined);
  });

  it('passes params through and returns plain objects without a success flag', async () => {
    const query = vi.fn().mockResolvedValue({ ok: true });
    installBridge(query);
    const out = await runDbQuery<{ ok: boolean }>('pluginToggle', { pluginId: 'p1', isEnabled: true });
    expect(out).toEqual({ ok: true });
    expect(query).toHaveBeenCalledWith('pluginToggle', { pluginId: 'p1', isEnabled: true });
  });

  it('returns null and zero as is', async () => {
    installBridge(vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(0));
    expect(await runDbQuery('a')).toBeNull();
    expect(await runDbQuery('b')).toBe(0);
  });

  it('unwraps { success: true, data }', async () => {
    installBridge(vi.fn().mockResolvedValue({ success: true, data: { amountPaise: 1250 } }));
    expect(await runDbQuery('voice:query')).toEqual({ amountPaise: 1250 });
  });

  it('throws the error text for { success: false, error }', async () => {
    installBridge(vi.fn().mockResolvedValue({ success: false, error: 'no such table' }));
    await expect(runDbQuery('x')).rejects.toThrow('no such table');
  });

  it('throws a plain message for { success: false } without error text', async () => {
    installBridge(vi.fn().mockResolvedValue({ success: false }));
    await expect(runDbQuery('x')).rejects.toThrow('Database query "x" failed.');
  });

  it('lets a bridge failure (thrown Error) pass through', async () => {
    installBridge(vi.fn().mockRejectedValue(new Error('SQLITE_BUSY')));
    await expect(runDbQuery('x')).rejects.toThrow('SQLITE_BUSY');
  });

  it('throws "Database is not ready" when window.lekhaDb is missing', async () => {
    vi.stubGlobal('window', {});
    await expect(runDbQuery('x')).rejects.toThrow('Database is not ready');
  });

  it('throws "Database is not ready" when there is no window at all', async () => {
    vi.stubGlobal('window', undefined);
    await expect(runDbQuery('x')).rejects.toThrow('Database is not ready');
  });
});
