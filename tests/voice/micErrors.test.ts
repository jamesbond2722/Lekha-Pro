import { describe, expect, it } from 'vitest';
import { MIC_BLOCKED, MIC_NOT_FOUND, micErrorMessage } from '../../src/components/voice/micErrors';

const named = (name: string, message = '') => Object.assign(new Error(message), { name });

describe('micErrorMessage', () => {
  it('blocked', () => {
    expect(micErrorMessage(named('NotAllowedError'))).toBe(MIC_BLOCKED);
    expect(MIC_BLOCKED).toBe('Microphone is blocked. In Windows: Settings > Privacy & security > Microphone > allow desktop apps.');
  });
  it('not found', () => {
    expect(micErrorMessage(named('NotFoundError'))).toBe(MIC_NOT_FOUND);
    expect(MIC_NOT_FOUND).toBe('No microphone found. Plug in a headset or choose another device.');
  });
  it('busy', () => {
    expect(micErrorMessage(named('NotReadableError'))).toContain('busy');
  });
  it('anything else keeps the real reason, and never returns empty text', () => {
    expect(micErrorMessage(new Error('odd failure'))).toBe('The microphone could not be started: odd failure');
    expect(micErrorMessage(undefined)).toBe('The microphone could not be started.');
  });
});
