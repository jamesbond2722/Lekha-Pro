import { topModal } from '../../shortcuts/typingGuard';

export function isListFocusedOverlay(container: HTMLElement | null): boolean {
  if (typeof document === 'undefined' || !container) return true;
  const openMenu = document.querySelector('[role="menu"], [role="listbox"]');
  if (openMenu && !openMenu.contains(container)) return false;
  const activeModal = topModal();
  const activeRoot: ParentNode = activeModal ?? document;
  if (activeModal && !activeModal.contains(container)) {
    return false;
  }
  const lists = Array.from(
    activeRoot.querySelectorAll<HTMLElement>('[data-keyboard-list="true"]'),
  ).filter(
    (el) =>
      !el.hidden &&
      el.closest('[hidden], [aria-hidden="true"]') === null &&
      el.style?.display !== 'none',
  );
  if (lists.length === 0) return true;
  const activeEl = document.activeElement;
  if (activeEl && activeEl !== document.body && activeEl !== document.documentElement) {
    const focusedList = lists.find((el) => el.contains(activeEl));
    if (focusedList) return focusedList === container;
  }
  return lists[0] === container;
}

export interface KeyMatchParams<T> {
  e: KeyboardEvent;
  items: T[];
  currentIndex: number;
  pageSize: number;
  getText?: (item: T) => string;
  updateIndex: (newIdx: number) => void;
  onEnter?: (item: T, index: number) => void;
  onSpace?: (item: T, index: number) => void;
  onShiftSpace?: (item: T, index: number) => void;
  onCtrlSpace?: () => void;
  onArrowRight?: (item: T, index: number) => void;
  onArrowLeft?: (item: T, index: number) => void;
  onEsc?: () => boolean | void;
  typeaheadBuffer: { current: string };
  typeaheadTimer: { current: ReturnType<typeof setTimeout> | null };
}

export function processKeyboardListEvent<T>({
  e,
  items,
  currentIndex,
  pageSize,
  getText,
  updateIndex,
  onEnter,
  onSpace,
  onShiftSpace,
  onCtrlSpace,
  onArrowRight,
  onArrowLeft,
  onEsc,
  typeaheadBuffer,
  typeaheadTimer,
}: KeyMatchParams<T>): void {
  if (e.key === 'Escape') {
    if (onEsc) {
      e.preventDefault();
      e.stopPropagation();
      onEsc();
    }
    return;
  }

  const hasModifier = e.ctrlKey || e.altKey || e.metaKey;
  const activeItem = items[currentIndex];

  if (e.key === 'Enter' && !hasModifier && !e.shiftKey) {
    if (activeItem) {
      e.preventDefault();
      e.stopPropagation();
      onEnter?.(activeItem, currentIndex);
    }
    return;
  }

  if (e.key === ' ') {
    if (e.ctrlKey && !e.altKey && !e.metaKey && onCtrlSpace) {
      e.preventDefault();
      e.stopPropagation();
      onCtrlSpace();
      return;
    }
    if (e.shiftKey && !hasModifier && (onShiftSpace || onSpace)) {
      if (activeItem) {
        e.preventDefault();
        e.stopPropagation();
        if (onShiftSpace) onShiftSpace(activeItem, currentIndex);
        else onSpace?.(activeItem, currentIndex);
      }
      return;
    }
    if (!hasModifier && !e.shiftKey && onSpace) {
      if (activeItem) {
        e.preventDefault();
        e.stopPropagation();
        onSpace(activeItem, currentIndex);
      }
      return;
    }
  }

  if (e.key === 'ArrowRight' && !hasModifier && onArrowRight) {
    if (activeItem) {
      e.preventDefault();
      e.stopPropagation();
      onArrowRight(activeItem, currentIndex);
    }
    return;
  }

  if (e.key === 'ArrowLeft' && !hasModifier && onArrowLeft) {
    if (activeItem) {
      e.preventDefault();
      e.stopPropagation();
      onArrowLeft(activeItem, currentIndex);
    }
    return;
  }

  if (e.key === 'ArrowDown' && !hasModifier) {
    if (items.length === 0) return;
    e.preventDefault();
    updateIndex(currentIndex + 1);
    return;
  }
  if (e.key === 'ArrowUp' && !hasModifier) {
    if (items.length === 0) return;
    e.preventDefault();
    updateIndex(currentIndex - 1);
    return;
  }
  if (e.key === 'PageDown' && !hasModifier) {
    if (items.length === 0) return;
    e.preventDefault();
    updateIndex(currentIndex + pageSize);
    return;
  }
  if (e.key === 'PageUp' && !hasModifier) {
    if (items.length === 0) return;
    e.preventDefault();
    updateIndex(currentIndex - pageSize);
    return;
  }
  if (e.key === 'Home' && !hasModifier) {
    if (items.length === 0) return;
    e.preventDefault();
    updateIndex(0);
    return;
  }
  if (e.key === 'End' && !hasModifier) {
    if (items.length === 0) return;
    e.preventDefault();
    updateIndex(items.length - 1);
    return;
  }

  if (e.key.length === 1 && !hasModifier && getText) {
    if (typeaheadTimer.current) clearTimeout(typeaheadTimer.current);
    typeaheadBuffer.current += e.key.toLowerCase();
    const searchStr = typeaheadBuffer.current;

    typeaheadTimer.current = setTimeout(() => {
      typeaheadBuffer.current = '';
    }, 600);

    let matchIdx = items.findIndex((item, idx) => {
      if (idx <= currentIndex && searchStr.length === 1) return false;
      return getText(item).toLowerCase().startsWith(searchStr);
    });
    if (matchIdx === -1) {
      matchIdx = items.findIndex((item) => getText(item).toLowerCase().startsWith(searchStr));
    }
    if (matchIdx === -1) {
      matchIdx = items.findIndex((item) => getText(item).toLowerCase().includes(searchStr));
    }
    if (matchIdx !== -1) {
      e.preventDefault();
      updateIndex(matchIdx);
    }
  }
}
