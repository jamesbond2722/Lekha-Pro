import type React from 'react';

const FOCUSABLE_SELECTOR =
  'input:not([type="hidden"]):not([type="button"]):not([type="reset"]):not([type="submit"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button[type="submit"]:not(:disabled)';

/**
 * Returns true when pressing Backspace on this element should step focus back
 * to the previous control instead of deleting a character in place.
 */
export function canStepBackOnBackspace(target: HTMLElement | null): boolean {
  if (!target) return false;
  if (target instanceof HTMLSelectElement || target instanceof HTMLButtonElement) return true;
  if (target instanceof HTMLInputElement) {
    if (target.type === 'checkbox' || target.type === 'radio' || target.type === 'submit' || target.type === 'button') {
      return true;
    }
    if (target.type === 'number') return target.value === '';
    return target.value.length === 0 || (target.selectionStart === 0 && target.selectionEnd === 0);
  }
  if (target instanceof HTMLTextAreaElement) {
    return target.value.length === 0 || (target.selectionStart === 0 && target.selectionEnd === 0);
  }
  return true;
}

function getVisibleFormControls(form: HTMLFormElement): HTMLElement[] {
  return Array.from(form.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) => {
    if (el.closest('[hidden], [aria-hidden="true"]')) return false;
    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
    }
    return true;
  });
}

/**
 * Moves focus to the next data field (or primary submit button) inside a form.
 */
export function focusNextFormControl(form: HTMLFormElement | null, fromElement: Element | null): void {
  if (!form) return;
  const controls = getVisibleFormControls(form);
  if (controls.length === 0) return;
  const idx = fromElement ? controls.indexOf(fromElement as HTMLElement) : -1;
  const next = idx >= 0 && idx + 1 < controls.length ? controls[idx + 1] : controls[controls.length - 1];
  next?.focus();
}

/**
 * Moves focus back to the previous data field inside a form.
 */
export function focusPrevFormControl(form: HTMLFormElement | null, fromElement: Element | null): void {
  if (!form) return;
  const controls = getVisibleFormControls(form);
  if (controls.length === 0) return;
  const idx = fromElement ? controls.indexOf(fromElement as HTMLElement) : 0;
  const prev = idx > 0 ? controls[idx - 1] : controls[0];
  prev?.focus();
  if (prev instanceof HTMLInputElement && prev.type !== 'checkbox') prev.select?.();
}

/**
 * Supports Tally-style Enter -> next field, Backspace -> previous field (at empty/start),
 * and Ctrl+A -> save inside master forms.
 */
export function handleMasterFormKeyDown(e: React.KeyboardEvent<HTMLFormElement>): void {
  if (e.ctrlKey && !e.altKey && !e.metaKey && (e.key === 'a' || e.key === 'A')) {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.requestSubmit();
    return;
  }
  const target = e.target as HTMLElement | null;
  if (!target || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;

  if (e.key === 'Backspace' && canStepBackOnBackspace(target)) {
    e.preventDefault();
    focusPrevFormControl(e.currentTarget, target);
    return;
  }

  if (
    target instanceof HTMLInputElement &&
    target.type === 'number' &&
    (e.key === 'ArrowUp' || e.key === 'ArrowDown')
  ) {
    e.preventDefault();
  }

  if (e.key === 'ArrowDown' && target.tagName !== 'TEXTAREA' && target.tagName !== 'SELECT') {
    e.preventDefault();
    focusNextFormControl(e.currentTarget, target);
    return;
  }

  if (e.key === 'ArrowUp' && target.tagName !== 'TEXTAREA' && target.tagName !== 'SELECT') {
    e.preventDefault();
    focusPrevFormControl(e.currentTarget, target);
    return;
  }

  if (e.key !== 'Enter') return;
  if (target.tagName === 'TEXTAREA' || target.tagName === 'BUTTON') return;
  if (
    target instanceof HTMLInputElement &&
    (target.type === 'submit' || target.type === 'button' || target.type === 'reset')
  ) {
    return;
  }
  e.preventDefault();
  focusNextFormControl(e.currentTarget, target);
}
