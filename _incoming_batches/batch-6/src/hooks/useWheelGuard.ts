/**
 * useWheelGuard.ts
 * ---------------------------------------------------------------------------
 * Thin React hook wrapping `guardWheelOnNumberInput` from scrollAndFocusGuards.
 *
 * Attach `onWheel={handleWheel}` to any number input. The handler:
 *   - Prevents default (blocks the value mutation) when the target is a
 *     number input with non-zero deltaY.
 *   - Never blurs â€” the accountant keeps typing.
 *
 * Also exports `useWheelGuardProps()` for one-line spread onto an input:
 *   <MoneyInput {...useWheelGuardProps()} ... />
 * ---------------------------------------------------------------------------
 */
import { useCallback } from 'react';
import { guardWheelOnNumberInput, type WheelGuardInputLike } from '../utils/scrollAndFocusGuards';

export interface UseWheelGuardResult {
  onWheel: (e: React.WheelEvent<HTMLInputElement>) => void;
}

function toInputLike(target: EventTarget | null): WheelGuardInputLike | null {
  if (!target || typeof target !== 'object') return null;
  const el = target as Partial<HTMLInputElement>;
  if (!el.tagName) return null;
  return {
    tagName: el.tagName,
    type: el.type ?? null,
    getAttribute: el.getAttribute?.bind(el),
  };
}

export function useWheelGuard(): UseWheelGuardResult {
  const onWheel = useCallback((e: React.WheelEvent<HTMLInputElement>) => {
    const decision = guardWheelOnNumberInput(toInputLike(e.target), e.deltaY);
    if (decision.prevent) {
      e.preventDefault();
    }
    if (decision.blur) {
      (e.target as HTMLInputElement).blur();
    }
  }, []);
  return { onWheel };
}

/**
 * Convenience: returns just `{ onWheel }` so components can spread it.
 * Identical to `useWheelGuard()` â€” exported under a distinct name to match
 * the intent-based merge blocks (which reference `useWheelGuardProps`).
 */
export function useWheelGuardProps(): UseWheelGuardResult {
  return useWheelGuard();
}
