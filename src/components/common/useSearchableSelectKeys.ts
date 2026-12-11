import type React from 'react';
import type { SearchableOption } from './SearchableSelect';

interface UseSearchableSelectKeysParams {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  query: string;
  value: string;
  filteredOptions: SearchableOption[];
  highlightedIndex: number;
  setHighlightedIndex: React.Dispatch<React.SetStateAction<number>>;
  openMenuWithValue: () => void;
  selectOption: (opt: SearchableOption, triggerEnter?: boolean) => void;
  onEnter?: () => void;
  onTab?: () => void;
  onEsc?: () => void;
  onBackspace?: () => void;
  onArrowUpWhenClosed?: () => void;
  onAltC?: () => void;
  onAlter?: (id: string) => void;
  onShowAll?: () => void;
}

export function createSearchableSelectKeyHandler(params: UseSearchableSelectKeysParams) {
  const {
    isOpen,
    setIsOpen,
    query,
    value,
    filteredOptions,
    highlightedIndex,
    setHighlightedIndex,
    openMenuWithValue,
    selectOption,
    onEnter,
    onTab,
    onEsc,
    onBackspace,
    onArrowUpWhenClosed,
    onAltC,
    onAlter,
    onShowAll
  } = params;

  return (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.altKey && (e.key === 'c' || e.key === 'C')) {
      e.preventDefault();
      e.stopPropagation();
      e.nativeEvent?.stopImmediatePropagation?.();
      setIsOpen(false);
      onAltC?.();
      return;
    }

    if (e.ctrlKey && e.key === 'Enter' && onAlter) {
      const targetId = isOpen ? filteredOptions[highlightedIndex]?.id : value;
      if (targetId) {
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(false);
        onAlter(targetId);
      }
      return;
    }

    if (e.altKey && (e.key === 'f' || e.key === 'F') && onShowAll) {
      e.preventDefault();
      e.stopPropagation();
      setIsOpen(false);
      onShowAll();
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (isOpen) setIsOpen(false);
      else onEsc?.();
      return;
    }

    if (e.key === 'Backspace' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey && query.length === 0) {
      setIsOpen(false);
      if (onBackspace) {
        e.preventDefault();
        e.stopPropagation();
        onBackspace();
      }
      return;
    }

    if (!isOpen) {
      if (e.key === 'ArrowUp' && !query && onArrowUpWhenClosed) {
        e.preventDefault();
        e.stopPropagation();
        onArrowUpWhenClosed();
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        openMenuWithValue();
        return;
      }
      if (e.key === 'Enter' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        e.stopPropagation();
        if (value && onEnter) onEnter();
        else openMenuWithValue();
        return;
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      setHighlightedIndex((prev) => Math.min(prev + 1, Math.max(0, filteredOptions.length - 1)));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      setHighlightedIndex((prev) => Math.max(prev - 1, 0));
      return;
    }
    if (e.key === 'Home' && filteredOptions.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      setHighlightedIndex(0);
      return;
    }
    if (e.key === 'End' && filteredOptions.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      setHighlightedIndex(filteredOptions.length - 1);
      return;
    }
    if (e.key === 'PageDown' && filteredOptions.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      setHighlightedIndex((prev) => Math.min(prev + 8, filteredOptions.length - 1));
      return;
    }
    if (e.key === 'PageUp' && filteredOptions.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      setHighlightedIndex((prev) => Math.max(prev - 8, 0));
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (filteredOptions.length > 0 && filteredOptions[highlightedIndex]) {
        selectOption(filteredOptions[highlightedIndex], true);
      } else {
        setIsOpen(false);
        onEnter?.();
      }
      return;
    }
    if (e.key === 'Tab') {
      if (isOpen && filteredOptions.length > 0 && filteredOptions[highlightedIndex]) {
        selectOption(filteredOptions[highlightedIndex], false);
      }
      setIsOpen(false);
      if (onTab && !e.shiftKey) {
        e.preventDefault();
        onTab();
      }
    }
  };
}
