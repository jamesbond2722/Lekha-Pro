import { useCallback, type RefObject } from 'react';

const FOCUSABLE_FIELD_SELECTOR = [
  'input:not([disabled]):not([type="hidden"]):not([tabindex="-1"])',
  'select:not([disabled]):not([tabindex="-1"])',
  'textarea:not([disabled]):not([tabindex="-1"])',
  'button[type="submit"]:not([disabled]):not([tabindex="-1"])',
  '[data-enter-target="true"]:not([disabled]):not([tabindex="-1"])'
].join(', ');

function isVisibleField(el: HTMLElement): boolean {
  if (el.getAttribute('aria-hidden') === 'true') return false;
  if (el.closest('[hidden], [aria-hidden="true"]')) return false;
  return true;
}

export interface EnterAsTabOptions {
  enabled?: boolean;
  onReachEnd?: () => void;
}

/**
 * Tally-style Enter-as-Tab navigation inside a form or modal container.
 * - Enter moves to the next focusable input/select/submit control.
 * - Shift+Enter moves backward.
 * - Respects e.defaultPrevented, <textarea>, <button>, and [data-no-enter-tab="true"].
 */
export function handleEnterAsTabKeyDown(
  container: HTMLElement | null,
  e: KeyboardEvent | React.KeyboardEvent,
  opts: EnterAsTabOptions = {}
): boolean {
  if (opts.enabled === false || e.defaultPrevented) return false;
  if (e.key !== 'Enter' || e.ctrlKey || e.metaKey || e.altKey) return false;
  if (!container) return false;

  const target = e.target instanceof HTMLElement ? e.target : null;
  if (!target || !container.contains(target)) return false;
  if (target.closest('[data-no-enter-tab="true"]')) return false;

  const tag = target.tagName;
  if (tag === 'BUTTON' || tag === 'A') return false;
  if (tag === 'TEXTAREA' && target.getAttribute('data-enter-advances') !== 'true') return false;

  const fields = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_FIELD_SELECTOR)).filter(isVisibleField);
  const idx = fields.indexOf(target);
  if (idx === -1) return false;

  const nextIdx = e.shiftKey ? idx - 1 : idx + 1;
  if (nextIdx >= 0 && nextIdx < fields.length) {
    e.preventDefault();
    fields[nextIdx].focus();
    return true;
  }

  if (!e.shiftKey && opts.onReachEnd) {
    e.preventDefault();
    opts.onReachEnd();
    return true;
  }

  return false;
}

export function useEnterAsTab(
  containerRef: RefObject<HTMLElement | null>,
  opts: EnterAsTabOptions = {}
) {
  const { enabled = true, onReachEnd } = opts;
  return useCallback(
    (e: React.KeyboardEvent) => {
      handleEnterAsTabKeyDown(containerRef.current, e, { enabled, onReachEnd });
    },
    [containerRef, enabled, onReachEnd]
  );
}
