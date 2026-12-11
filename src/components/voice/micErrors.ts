// Plain-language microphone messages (pure).

export const MIC_BLOCKED =
  'Microphone is blocked. In Windows: Settings > Privacy & security > Microphone > allow desktop apps.';
export const MIC_NOT_FOUND = 'No microphone found. Plug in a headset or choose another device.';

export function micErrorMessage(e: unknown): string {
  const name = typeof e === 'object' && e !== null && 'name' in e ? String((e as { name: unknown }).name) : '';
  const message = e instanceof Error ? e.message.trim() : typeof e === 'string' ? e.trim() : '';
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') return MIC_BLOCKED;
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') return MIC_NOT_FOUND;
  if (name === 'NotReadableError' || name === 'AbortError') {
    return 'The microphone is busy or not working. Close other programs that use it and try again.';
  }
  return message ? `The microphone could not be started: ${message}` : 'The microphone could not be started.';
}
