/**
 * Global Select-All on Keyboard Focus (P1-3).
 * When a user tabs/Enters into a text or numeric input using the keyboard,
 * selects the existing value so typing immediately replaces it (Tally-style).
 * Never hijacks mouse clicks or inputs marked with `data-no-select-on-focus`.
 */
const SELECTABLE_INPUT_TYPES = new Set(['text', 'search', 'tel', 'url', 'email', 'number', '']);

export function attachKeyboardSelectOnFocus(doc: Document = document): () => void {
  let lastInteractionWasPointer = false;

  const onPointerDown = () => {
    lastInteractionWasPointer = true;
  };
  const onKeyDown = () => {
    lastInteractionWasPointer = false;
  };
  const onFocusIn = (e: FocusEvent) => {
    if (lastInteractionWasPointer) return;
    const target = e.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
    if (target.disabled || target.readOnly) return;
    if (target.hasAttribute('data-no-select-on-focus') || target.closest('[data-no-select-on-focus]')) return;
    if (target instanceof HTMLInputElement && !SELECTABLE_INPUT_TYPES.has((target.type || '').toLowerCase())) {
      return;
    }
    if (target.value && typeof target.select === 'function') {
      target.select();
    }
  };

  doc.addEventListener('pointerdown', onPointerDown, true);
  doc.addEventListener('mousedown', onPointerDown, true);
  doc.addEventListener('keydown', onKeyDown, true);
  doc.addEventListener('focusin', onFocusIn, true);

  return () => {
    doc.removeEventListener('pointerdown', onPointerDown, true);
    doc.removeEventListener('mousedown', onPointerDown, true);
    doc.removeEventListener('keydown', onKeyDown, true);
    doc.removeEventListener('focusin', onFocusIn, true);
  };
}
