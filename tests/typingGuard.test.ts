// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  isTypingTarget,
  isTextEntryElement,
  isPlainCharacterKey,
  isTypingSensitiveKey,
  hasOpenModal,
  canRunShortcut,
  MODAL_ROOT_ATTRIBUTE,
  topModal
} from '../src/shortcuts/typingGuard';

/**
 * These tests prove engineering rule 2: plain letters, digits, space and arrow
 * keys must never act as shortcuts (and never be swallowed) while the user is
 * typing in a field or while a dialog is open.
 */

function keyEvent(
  key: string,
  options: Partial<KeyboardEventInit> & { target?: Element } = {}
): KeyboardEvent {
  const { target, ...init } = options;
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    ...init
  });

  if (target) {
    Object.defineProperty(event, 'target', { value: target, configurable: true });
  }
  return event;
}

describe('typingGuard', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('recognises every kind of text entry field', () => {
    const input = document.createElement('input');
    const textarea = document.createElement('textarea');
    const select = document.createElement('select');
    const contentEditable = document.createElement('div');
    contentEditable.setAttribute('contenteditable', 'true');
    // jsdom does not derive isContentEditable from the attribute
    Object.defineProperty(contentEditable, 'isContentEditable', { value: true });
    const button = document.createElement('button');

    expect(isTextEntryElement(input)).toBe(true);
    expect(isTextEntryElement(textarea)).toBe(true);
    expect(isTextEntryElement(select)).toBe(true);
    expect(isTextEntryElement(contentEditable)).toBe(true);
    expect(isTextEntryElement(button)).toBe(false);
    expect(isTextEntryElement(null)).toBe(false);
  });

  it('treats a keydown inside an input as typing', () => {
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();

    expect(isTypingTarget(keyEvent('c', { target: input }))).toBe(true);
    expect(isTypingTarget(keyEvent('c'))).toBe(true); // focus is in the input
  });

  it('does not treat a keydown on the body as typing', () => {
    const div = document.createElement('div');
    document.body.appendChild(div);
    div.focus();

    expect(isTypingTarget(keyEvent('c', { target: document.body }))).toBe(false);
  });

  it('classifies plain letters, digits and arrows as typing-sensitive keys', () => {
    expect(isPlainCharacterKey(keyEvent('c'))).toBe(true);
    expect(isPlainCharacterKey(keyEvent('7'))).toBe(true);
    expect(isPlainCharacterKey(keyEvent('c', { ctrlKey: true }))).toBe(false);
    expect(isPlainCharacterKey(keyEvent('Enter'))).toBe(false);

    expect(isTypingSensitiveKey(keyEvent('ArrowDown'))).toBe(true);
    expect(isTypingSensitiveKey(keyEvent(' '))).toBe(true);
    expect(isTypingSensitiveKey(keyEvent('Escape'))).toBe(false);
    expect(isTypingSensitiveKey(keyEvent('F5'))).toBe(false);
  });

  it('sees an open dialog marked with the modal attribute', () => {
    expect(hasOpenModal()).toBe(false);

    const dialog = document.createElement('div');
    dialog.setAttribute(MODAL_ROOT_ATTRIBUTE, 'true');
    document.body.appendChild(dialog);

    expect(hasOpenModal()).toBe(true);
  });

  it('blocks a plain shortcut while typing but allows it on the page', () => {
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();
    const typed = keyEvent('o', { target: input });

    expect(canRunShortcut(typed)).toBe(false);
    // ... and the guard must not have consumed anything
    expect(typed.defaultPrevented).toBe(false);

    input.blur();
    (document.activeElement as HTMLElement | null)?.blur?.();
    expect(canRunShortcut(keyEvent('o', { target: document.body }))).toBe(true);
  });

  it('allows Ctrl commands while typing when the definition says so', () => {
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();

    expect(canRunShortcut(keyEvent('a', { target: input, ctrlKey: true }), {
      allowInInputs: true
    })).toBe(true);
    expect(canRunShortcut(keyEvent('a', { target: input, ctrlKey: true }))).toBe(false);
  });

  it('blocks plain shortcuts behind an open dialog but still allows Esc', () => {
    const dialog = document.createElement('div');
    dialog.setAttribute(MODAL_ROOT_ATTRIBUTE, 'true');
    document.body.appendChild(dialog);

    const gatewayKey = keyEvent('d', { target: document.body });
    expect(canRunShortcut(gatewayKey)).toBe(false);
    expect(gatewayKey.defaultPrevented).toBe(false);

    expect(canRunShortcut(keyEvent('Escape', { target: document.body }), {
      allowInModalOpen: true
    })).toBe(true);
  });

  it('blocks F-keys, arrows, Ctrl combos and underlying modal handlers when a dialog is stacked', () => {
    const bottom = document.createElement('div');
    bottom.setAttribute(MODAL_ROOT_ATTRIBUTE, 'true');
    const top = document.createElement('div');
    top.setAttribute(MODAL_ROOT_ATTRIBUTE, 'true');
    document.body.append(bottom, top);

    expect(topModal()).toBe(top);

    // Background F-keys and Ctrl combos (like F2, F3, Ctrl+F2, F12) must not leak behind a modal
    expect(canRunShortcut(keyEvent('F2', { target: document.body }))).toBe(false);
    expect(canRunShortcut(keyEvent('F3', { target: document.body }))).toBe(false);
    expect(canRunShortcut(keyEvent('F2', { target: document.body, ctrlKey: true }))).toBe(false);
    expect(canRunShortcut(keyEvent('F12', { target: document.body }))).toBe(false);

    // Underlying stacked dialog must not run even with allowInModalOpen; only top modal owns it
    expect(canRunShortcut(keyEvent('Escape', { target: document.body }), {
      allowInModalOpen: true,
      ownerModal: bottom
    })).toBe(false);
    expect(canRunShortcut(keyEvent('Escape', { target: document.body }), {
      allowInModalOpen: true,
      ownerModal: top
    })).toBe(true);
  });
});
