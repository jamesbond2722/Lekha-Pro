import { describe, expect, it } from 'vitest';
import {
  isQueueBusy,
  makeQueueItem,
  nextWaiting,
  scanQueueReducer,
  type ScanQueueItem,
} from '../../src/components/scan/scanQueue';

const f = (name: string) => new File(['x'], name);
const item = (id: string, kind: ScanQueueItem['kind'] = 'text') => makeQueueItem(id, f(`${id}.txt`), kind);

describe('makeQueueItem', () => {
  it('starts a normal file as waiting at 0%', () => {
    const i = item('a');
    expect(i.status).toBe('waiting');
    expect(i.progress).toBe(0);
    expect(i.error).toBeUndefined();
  });
  it('starts a bad file as failed with its message', () => {
    const i = makeQueueItem('b', f('b.exe'), 'unsupported', 'Not allowed');
    expect(i.status).toBe('failed');
    expect(i.error).toBe('Not allowed');
  });
});

describe('scanQueueReducer', () => {
  it('adds items in order and ignores an id that is already there', () => {
    const s1 = scanQueueReducer([], { type: 'add', items: [item('a'), item('b')] });
    expect(s1.map((i) => i.id)).toEqual(['a', 'b']);
    const s2 = scanQueueReducer(s1, { type: 'add', items: [item('a'), item('c')] });
    expect(s2.map((i) => i.id)).toEqual(['a', 'b', 'c']);
    expect(scanQueueReducer(s2, { type: 'add', items: [item('a')] })).toBe(s2);
  });

  it('moves waiting -> reading -> ready and sets progress to 100', () => {
    let s = scanQueueReducer([], { type: 'add', items: [item('a')] });
    s = scanQueueReducer(s, { type: 'start', id: 'a' });
    expect(s[0].status).toBe('reading');
    s = scanQueueReducer(s, { type: 'progress', id: 'a', progress: 40 });
    expect(s[0].progress).toBe(40);
    s = scanQueueReducer(s, { type: 'ready', id: 'a' });
    expect(s[0]).toMatchObject({ status: 'ready', progress: 100 });
  });

  it('keeps progress between 0 and 100 as a whole number', () => {
    let s = scanQueueReducer([], { type: 'add', items: [item('a')] });
    s = scanQueueReducer(s, { type: 'start', id: 'a' });
    expect(scanQueueReducer(s, { type: 'progress', id: 'a', progress: 250 })[0].progress).toBe(100);
    expect(scanQueueReducer(s, { type: 'progress', id: 'a', progress: -5 })[0].progress).toBe(0);
    expect(scanQueueReducer(s, { type: 'progress', id: 'a', progress: 33.6 })[0].progress).toBe(34);
    expect(scanQueueReducer(s, { type: 'progress', id: 'a', progress: NaN })[0].progress).toBe(0);
  });

  it('records a failure message and can fail a file that is still waiting', () => {
    let s = scanQueueReducer([], { type: 'add', items: [item('a'), item('b')] });
    s = scanQueueReducer(s, { type: 'start', id: 'a' });
    s = scanQueueReducer(s, { type: 'fail', id: 'a', error: 'Reading PDF files is added in the next step' });
    expect(s[0]).toMatchObject({ status: 'failed', error: 'Reading PDF files is added in the next step' });
    s = scanQueueReducer(s, { type: 'fail', id: 'b', error: 'Stopped' });
    expect(s[1].status).toBe('failed');
  });

  it('ignores steps that do not make sense and unknown ids (same state returned)', () => {
    const s = scanQueueReducer([], { type: 'add', items: [item('a')] });
    expect(scanQueueReducer(s, { type: 'ready', id: 'a' })).toBe(s); // not reading yet
    expect(scanQueueReducer(s, { type: 'progress', id: 'a', progress: 10 })).toBe(s); // not reading yet
    expect(scanQueueReducer(s, { type: 'start', id: 'zzz' })).toBe(s);
    const done = scanQueueReducer(scanQueueReducer(s, { type: 'start', id: 'a' }), { type: 'ready', id: 'a' });
    expect(scanQueueReducer(done, { type: 'start', id: 'a' })).toBe(done); // finished stays finished
    expect(scanQueueReducer(done, { type: 'fail', id: 'a', error: 'late' })).toBe(done);
  });

  it('removes a file, but not while it is being read', () => {
    let s = scanQueueReducer([], { type: 'add', items: [item('a'), item('b')] });
    s = scanQueueReducer(s, { type: 'start', id: 'a' });
    expect(scanQueueReducer(s, { type: 'remove', id: 'a' })).toBe(s);
    const after = scanQueueReducer(s, { type: 'remove', id: 'b' });
    expect(after.map((i) => i.id)).toEqual(['a']);
    expect(scanQueueReducer(after, { type: 'remove', id: 'nope' })).toBe(after);
  });

  it('does not change the old state object', () => {
    const s = scanQueueReducer([], { type: 'add', items: [item('a')] });
    const snapshot = JSON.stringify(s.map((i) => [i.id, i.status, i.progress]));
    scanQueueReducer(s, { type: 'start', id: 'a' });
    expect(JSON.stringify(s.map((i) => [i.id, i.status, i.progress]))).toBe(snapshot);
  });
});

describe('queue helpers', () => {
  it('nextWaiting returns the first waiting file and skips failed ones', () => {
    const bad = makeQueueItem('bad', f('x.exe'), 'unsupported', 'no');
    const s = scanQueueReducer([], { type: 'add', items: [bad, item('a'), item('b')] });
    expect(nextWaiting(s)?.id).toBe('a');
    expect(nextWaiting([bad])).toBeUndefined();
  });
  it('isQueueBusy is true only while a file is being read', () => {
    let s = scanQueueReducer([], { type: 'add', items: [item('a')] });
    expect(isQueueBusy(s)).toBe(false);
    s = scanQueueReducer(s, { type: 'start', id: 'a' });
    expect(isQueueBusy(s)).toBe(true);
    s = scanQueueReducer(s, { type: 'ready', id: 'a' });
    expect(isQueueBusy(s)).toBe(false);
  });
});
