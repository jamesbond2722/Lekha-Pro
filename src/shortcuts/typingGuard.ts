/**
 * Central typing / modal guard for keyboard shortcuts.
 *
 * Rule (KILO_MASTER_PROMPT section 2.2): a plain letter, digit, space or arrow key
 * must never be treated as a shortcut while the user is typing in a field, and in
 * that situation it must never be swallowed with preventDefault().
 *
 * Rule (section 2.2): while a dialog is open, plain keys belong to the dialog, not
 * to the screen behind it.
 */

import {
  hasOpenModal as stackHasOpenModal,
  topModal as stackTopModal
} from './modalStack';

const TEXT_INPUT_TYPES = new Set([
  'text',
  'search',
  'email',
  'number',
  'password',
  'tel',
  'url',
  'date',
  'datetime-local',
  'month',
  'time',
  'week'
]);

/** Attribute a dialog puts on its outermost element so the guard can see it. */
export const MODAL_ROOT_ATTRIBUTE = 'data-modal-root';

/** True when the element is a place where the user types text. */
export function isTextEntryElement(el: Element | null | undefined): boolean {
  if (!el || typeof (el as Element).getAttribute !== 'function') return false;

  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;

  if (tag === 'INPUT') {
    const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
    return TEXT_INPUT_TYPES.has(type);
  }

  if ((el as HTMLElement).isContentEditable) return true;

  const role = el.getAttribute('role');
  if (role === 'textbox' || role === 'searchbox' || role === 'combobox') return true;

  return false;
}

/**
 * True when the keyboard event happened while the user was typing.
 * Checks the event target first, then the focused element (a window-level
 * listener can receive the event with document.body as its target).
 */
export function isTypingTarget(event: KeyboardEvent): boolean {
  if (isTextEntryElement(event.target as Element | null)) return true;
  if (typeof document !== 'undefined' && isTextEntryElement(document.activeElement)) {
    return true;
  }
  return false;
}

/** True when Ctrl, Alt or Meta is held (so the key is a command, not text). */
export function hasCommandModifier(e: KeyboardEvent): boolean {
  return !!(e.ctrlKey || e.altKey || e.metaKey);
}

/** A single printable character with no command modifier, e.g. `c` or `7`. */
export function isPlainCharacterKey(e: KeyboardEvent): boolean {
  return !hasCommandModifier(e) && e.key.length === 1;
}

const NAVIGATION_KEYS = new Set([
  ' ',
  'Spacebar',
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'Enter',
  'Tab'
]);

/** A key that means "move or confirm" rather than "run a command". */
export function isNavigationKey(e: KeyboardEvent): boolean {
  return !hasCommandModifier(e) && NAVIGATION_KEYS.has(e.key);
}

/**
 * Keys that must never act as a shortcut while typing or while a dialog is open.
 * Esc, function keys and Ctrl/Alt combinations are deliberately not included.
 */
export function isTypingSensitiveKey(e: KeyboardEvent): boolean {
  return isPlainCharacterKey(e) || isNavigationKey(e);
}

/** Returns the topmost open modal element from the priority modal stack (with legacy DOM fallback). */
export function topModal(): Element | null {
  return stackTopModal();
}

/** True when any modal is open on screen. */
export function hasOpenModal(): boolean {
  return stackHasOpenModal();
}

/**
 * The single decision used by useShortcut and by screen-level key handlers.
 * Returns true when the shortcut may run.
 */
export function canRunShortcut(
  e: KeyboardEvent,
  options: {
    allowInInputs?: boolean;
    allowInModalOpen?: boolean;
    ownerModal?: Element | null;
    requireTopModalMatch?: boolean;
  } = {}
): boolean {
  const {
    allowInInputs = false,
    allowInModalOpen = false,
    ownerModal,
    requireTopModalMatch = ownerModal !== undefined
  } = options;

  // 1. Typing always wins.
  if (isTypingTarget(e) && !allowInInputs) return false;

  // 2. While a window is open, gate strictly by topmost dialog ownership / allowInModalOpen.
  const top = topModal();
  if (top) {
    if (requireTopModalMatch && (!ownerModal || ownerModal !== top)) {
      return false;
    }
    return allowInModalOpen;
  }
  return true;
}
