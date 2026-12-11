/**
 * Shared focus management helpers for ModalShell:
 * - Deterministic initial focus (autofocus -> safe button -> first input -> first control)
 * - Cyclic Tab / Shift+Tab focus trap
 * - Document focusin guard preventing focus from escaping top modal
 */

import { isTopModal } from './modalStack';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])'
].join(', ');

const INPUT_SELECTOR = [
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])'
].join(', ');

export type InitialFocusMode = 'auto' | 'safe-button' | 'first';

function isElementVisibleForFocus(el: HTMLElement): boolean {
  if (el.hasAttribute('disabled') || el.tabIndex < 0) return false;
  if (el.getAttribute('aria-hidden') === 'true') return false;
  if (el.closest('[hidden], [aria-hidden="true"]')) return false;
  if (el.style?.display === 'none' || el.style?.visibility === 'hidden') return false;
  return true;
}

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    isElementVisibleForFocus
  );
}

export function focusInitialElement(
  container: HTMLElement,
  mode: InitialFocusMode = 'auto'
): void {
  const tryFocus = (el: HTMLElement | null | undefined): boolean => {
    if (!el || !isElementVisibleForFocus(el)) return false;
    el.focus();
    return document.activeElement === el;
  };

  if (mode === 'safe-button') {
    if (tryFocus(container.querySelector<HTMLElement>('[data-safe-button="true"]'))) return;
    if (tryFocus(container.querySelector<HTMLElement>('[data-autofocus]'))) return;
  } else if (mode === 'auto') {
    if (tryFocus(container.querySelector<HTMLElement>('[data-autofocus]'))) return;
    if (tryFocus(container.querySelector<HTMLElement>(INPUT_SELECTOR))) return;
    if (tryFocus(container.querySelector<HTMLElement>('[data-safe-button="true"]'))) return;
  }

  const focusables = getFocusableElements(container);
  if (focusables.length > 0) {
    focusables[0].focus();
    return;
  }
  container.focus();
}

export function handleTabTrapKeyDown(e: KeyboardEvent, container: HTMLElement): boolean {
  if (e.key !== 'Tab') return false;
  const focusables = getFocusableElements(container);
  e.preventDefault();
  e.stopPropagation();

  if (focusables.length === 0) {
    container.focus();
    return true;
  }

  const active = document.activeElement as HTMLElement | null;
  const idx = active ? focusables.indexOf(active) : -1;

  if (e.shiftKey) {
    const prevIdx = idx <= 0 ? focusables.length - 1 : idx - 1;
    focusables[prevIdx].focus();
  } else {
    const nextIdx = idx < 0 || idx >= focusables.length - 1 ? 0 : idx + 1;
    focusables[nextIdx].focus();
  }
  return true;
}

export function attachModalFocusGuard(container: HTMLElement): () => void {
  const onFocusIn = (e: FocusEvent) => {
    if (!isTopModal(container)) return;
    const target = e.target as Node | null;
    if (target && container.contains(target)) return;
    const focusables = getFocusableElements(container);
    if (focusables.length > 0) focusables[0].focus();
    else container.focus();
  };
  document.addEventListener('focusin', onFocusIn, true);
  return () => document.removeEventListener('focusin', onFocusIn, true);
}
