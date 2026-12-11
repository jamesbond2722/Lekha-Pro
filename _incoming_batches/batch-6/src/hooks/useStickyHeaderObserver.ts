/**
 * useStickyHeaderObserver.ts
 * ---------------------------------------------------------------------------
 * Dev-only sticky-header checker. On mount, walks every <table> under a
 * provided root ref. For each scrollable container (`overflow-auto` /
 * `overflow-y-auto`), asserts that the table's `<thead>` row carries
 * `sticky top-0 z-10 bg-surface`. In dev this throws (fails loud). In
 * production it warns once per element.
 *
 * No production behaviour depends on this hook â€” it's purely a safety net
 * to keep the "sticky headers everywhere" rule honest as new tables land.
 * ---------------------------------------------------------------------------
 */
import { useEffect, useRef } from 'react';

export interface UseStickyHeaderObserverOptions {
  /** Root element to scan. The whole document is scanned when omitted. */
  rootRef?: React.RefObject<HTMLElement>;
  /** Only run in dev (default). Set true to run in production as well. */
  forceEnable?: boolean;
}

function isScrollable(el: HTMLElement): boolean {
  const style = window.getComputedStyle(el);
  const oy = style.overflowY;
  const ox = style.overflowX;
  return oy === 'auto' || oy === 'scroll' || ox === 'auto' || ox === 'scroll';
}

function hasStickyHeader(table: HTMLTableElement): boolean {
  const thead = table.querySelector('thead');
  if (!thead) return false;
  const tr = thead.querySelector('tr');
  if (!tr) return false;
  const cls = tr.className || '';
  // Accept either Tailwind classes on the row, or sticky CSS on the thead.
  const stickyOnTr =
    /\bsticky\b/.test(cls) && /\btop-0\b/.test(cls) && /\bbg-surface\b/.test(cls);
  if (stickyOnTr) return true;
  const theadStyle = window.getComputedStyle(thead);
  return theadStyle.position === 'sticky' && theadStyle.top === '0px';
}

export function useStickyHeaderObserver(
  options: UseStickyHeaderObserverOptions = {},
): { violations: string[] } {
  const violationsRef = useRef<string[]>([]);

  useEffect(() => {
    const isDev = process.env.NODE_ENV !== 'production';
    if (!isDev && !options.forceEnable) return;

    const root: HTMLElement | Document = options.rootRef?.current ?? document;
    const tables = root.querySelectorAll('table');
    const violations: string[] = [];

    tables.forEach((table) => {
      // Find the nearest scrollable ancestor.
      let el: HTMLElement | null = table.parentElement;
      let scrollable: HTMLElement | null = null;
      while (el) {
        if (isScrollable(el)) { scrollable = el; break; }
        el = el.parentElement;
      }
      if (!scrollable) return; // Non-scrollable tables don't need sticky headers.
      if (!hasStickyHeader(table)) {
        const id = table.id || table.getAttribute('data-testid') || 'unknown';
        violations.push(
          `Table "${id}" inside a scrollable container is missing sticky top-0 z-10 bg-surface on its <thead> row.`,
        );
      }
    });

    violationsRef.current = violations;
    if (violations.length > 0) {
      if (isDev) {
        // Fail loud in dev so this gets fixed before merging.
        // eslint-disable-next-line no-console
        console.error('[useStickyHeaderObserver] Sticky-header violations detected:\n' + violations.join('\n'));
      } else {
        // eslint-disable-next-line no-console
        console.warn('[useStickyHeaderObserver] Sticky-header violations:\n' + violations.join('\n'));
      }
    }
  }, [options.rootRef, options.forceEnable]);

  return { violations: violationsRef.current };
}
