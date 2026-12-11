// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

const rec = vi.hoisted(() => ({ startMicRecording: vi.fn(), listMics: vi.fn(), playRecording: vi.fn() }));
const prefs = vi.hoisted(() => ({ loadMicChoice: vi.fn(), saveMicChoice: vi.fn() }));
vi.mock('../../src/components/voice/micRecorder', () => rec);
vi.mock('../../src/components/voice/micPrefs', () => prefs);

import { useMicCapture } from '../../src/components/voice/useMicCapture';
import { MIC_BLOCKED, MIC_NOT_FOUND } from '../../src/components/voice/micErrors';

beforeEach(() => {
  vi.clearAllMocks();
  rec.listMics.mockResolvedValue([{ id: 'm1', label: 'Headset' }]);
  prefs.loadMicChoice.mockResolvedValue('m1');
  prefs.saveMicChoice.mockResolvedValue(undefined);
});

describe('useMicCapture', () => {
  it('loads devices and the remembered choice', async () => {
    const { result } = renderHook(() => useMicCapture());
    await waitFor(() => expect(result.current.deviceId).toBe('m1'));
    expect(result.current.devices).toEqual([{ id: 'm1', label: 'Headset' }]);
  });

  it('shows the friendly message when the microphone is blocked / missing', async () => {
    const { result } = renderHook(() => useMicCapture());
    rec.startMicRecording.mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'NotAllowedError' }));
    await act(async () => { result.current.toggle(); });
    await waitFor(() => expect(result.current.phase).toBe('error'));
    expect(result.current.error).toBe(MIC_BLOCKED);
    rec.startMicRecording.mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'NotFoundError' }));
    await act(async () => { result.current.toggle(); });
    await waitFor(() => expect(result.current.error).toBe(MIC_NOT_FOUND));
  });

  it('records, finishes and offers playback', async () => {
    let cbs: any;
    const handle = { stop: vi.fn(), cancel: vi.fn() };
    rec.startMicRecording.mockImplementation(async (_id: string, c: any) => { cbs = c; return handle; });
    const { result } = renderHook(() => useMicCapture());
    await act(async () => { result.current.toggle(); });
    await waitFor(() => expect(result.current.phase).toBe('listening'));
    act(() => cbs.onLevel(0.6));
    expect(result.current.level).toBe(0.6);
    act(() => cbs.onFinish({ pcm: new Int16Array(51200), seconds: 3.2, reason: 'silence' }));
    expect(result.current.phase).toBe('recorded');
    expect(result.current.recorded?.seconds).toBe(3.2);
  });

  it('Esc cancels and releases the microphone; unmount does too', async () => {
    const handle = { stop: vi.fn(), cancel: vi.fn() };
    rec.startMicRecording.mockResolvedValue(handle);
    const { result, unmount } = renderHook(() => useMicCapture());
    await act(async () => { result.current.toggle(); });
    await waitFor(() => expect(result.current.phase).toBe('listening'));
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    expect(handle.cancel).toHaveBeenCalled();
    expect(result.current.phase).toBe('idle');
    await act(async () => { result.current.toggle(); });
    await waitFor(() => expect(result.current.phase).toBe('listening'));
    unmount();
    expect(handle.cancel).toHaveBeenCalledTimes(2);
  });

  it('Alt+M starts recording; a failed save of the choice is shown', async () => {
    rec.startMicRecording.mockResolvedValue({ stop: vi.fn(), cancel: vi.fn() });
    prefs.saveMicChoice.mockRejectedValueOnce(new Error('locked'));
    const { result } = renderHook(() => useMicCapture());
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', altKey: true })); });
    await waitFor(() => expect(result.current.phase).toBe('listening'));
    await act(async () => { await result.current.selectDevice('m2'); });
    expect(result.current.notice).toContain('locked');
  });
});
