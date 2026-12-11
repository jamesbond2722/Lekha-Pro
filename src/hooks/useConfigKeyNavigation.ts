import { useEffect, useCallback, type RefObject } from 'react';

function getConfigFocusables(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      '[role="switch"], select, [data-config-row="true"], [data-config-option="true"], [data-config-action="true"]'
    )
  ).filter((el) => !el.hasAttribute('disabled') && el.getAttribute('aria-disabled') !== 'true');
}

function setNativeSelectValue(sel: HTMLSelectElement, nextVal: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
  if (setter) setter.call(sel, nextVal);
  else sel.value = nextVal;
  sel.dispatchEvent(new Event('change', { bubbles: true }));
}

export function useConfigKeyNavigation(opts: {
  containerRef: RefObject<HTMLElement>;
  enabled?: boolean;
  onConfirm?: () => void;
  autoFocusFirst?: boolean;
}) {
  const { containerRef, enabled = true, onConfirm, autoFocusFirst = false } = opts;

  useEffect(() => {
    if (!enabled || !autoFocusFirst) return;
    const focusFirst = () => {
      const items = getConfigFocusables(containerRef.current);
      if (document.activeElement instanceof HTMLElement && items.includes(document.activeElement)) return;
      const preferred = items.find((el) => !el.dataset.configAction) || items[0];
      preferred?.focus();
    };
    focusFirst();
    const raf = requestAnimationFrame(focusFirst);
    return () => cancelAnimationFrame(raf);
  }, [enabled, autoFocusFirst, containerRef]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLElement>) => {
      if (!enabled) return;
      const items = getConfigFocusables(containerRef.current);
      if (items.length === 0) return;

      const activeEl = document.activeElement as HTMLElement | null;
      const idx = items.indexOf(activeEl as HTMLElement);

      if ((e.ctrlKey || e.metaKey) && (e.key === 'Enter' || e.key.toLowerCase() === 'a')) {
        if (onConfirm) {
          e.preventDefault();
          onConfirm();
        }
        return;
      }

      if ((e.key === 'Home' || e.key === 'End') && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
        const tag = activeEl?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        e.stopPropagation();
        const edge = e.key === 'Home' ? items[0] : items[items.length - 1];
        edge?.focus();
        edge?.scrollIntoView?.({ block: 'nearest' });
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        const nextIdx = idx < 0 ? 0 : Math.min(items.length - 1, idx + 1);
        items[nextIdx]?.focus();
        items[nextIdx]?.scrollIntoView?.({ block: 'nearest' });
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        const prevIdx = idx < 0 ? 0 : Math.max(0, idx - 1);
        items[prevIdx]?.focus();
        items[prevIdx]?.scrollIntoView?.({ block: 'nearest' });
        return;
      }

      const target = idx >= 0 ? items[idx] : null;
      if (!target) return;

      // Skip Y/N/Backspace interception if user is typing inside a text input
      if (activeEl?.tagName === 'INPUT' || activeEl?.tagName === 'TEXTAREA') return;

      if (e.key === 'Backspace') {
        e.preventDefault();
        e.stopPropagation();
        const prevIdx = Math.max(0, idx - 1);
        items[prevIdx]?.focus();
        items[prevIdx]?.scrollIntoView?.({ block: 'nearest' });
        return;
      }

      const advance = () => {
        if (idx + 1 < items.length) {
          items[idx + 1]?.focus();
          items[idx + 1]?.scrollIntoView?.({ block: 'nearest' });
        } else {
          onConfirm?.();
        }
      };

      if (target.dataset.configAction === 'true') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          target.click();
        } else if (e.key === 'ArrowRight' && idx + 1 < items.length) {
          e.preventDefault();
          items[idx + 1]?.focus();
        } else if (e.key === 'ArrowLeft' && idx > 0) {
          e.preventDefault();
          items[idx - 1]?.focus();
        }
        return;
      }

      if (target.dataset.configOption === 'true') {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          target.dispatchEvent(
            new CustomEvent('lekhapro_cycle_option', {
              bubbles: true,
              detail: { delta: e.key === 'ArrowLeft' ? -1 : 1 }
            })
          );
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          advance();
          return;
        }
      }

      if (target.tagName === 'SELECT') {
        const sel = target as HTMLSelectElement;
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          const delta = e.key === 'ArrowLeft' ? -1 : 1;
          const nextOpt = (sel.selectedIndex + delta + sel.options.length) % sel.options.length;
          setNativeSelectValue(sel, sel.options[nextOpt].value);
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          advance();
          return;
        }
      }

      const isSwitch = target.getAttribute('role') === 'switch' || target.dataset.configRow === 'true';
      if (!isSwitch) return;

      const lower = e.key.toLowerCase();
      if (lower === 'y') {
        e.preventDefault();
        e.stopPropagation();
        if (target.getAttribute('aria-checked') !== 'true') target.click();
        advance();
      } else if (lower === 'n') {
        e.preventDefault();
        e.stopPropagation();
        if (target.getAttribute('aria-checked') === 'true') target.click();
        advance();
      } else if (e.key === ' ' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        target.click();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        target.click();
        advance();
      }
    },
    [enabled, containerRef, onConfirm]
  );

  return { handleKeyDown };
}
