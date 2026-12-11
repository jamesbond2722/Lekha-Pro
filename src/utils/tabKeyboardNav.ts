import type React from 'react';

/**
 * Handles ArrowLeft / ArrowRight / Home / End navigation across a horizontal
 * button tab bar without duplicating key handling per hub view.
 */
export function handleHorizontalTabKeyDown<T extends string>(
  e: React.KeyboardEvent,
  ids: readonly T[],
  activeId: T,
  onSelect: (nextId: T) => void
): void {
  if (ids.length === 0) return;
  const idx = Math.max(0, ids.indexOf(activeId));
  let nextIdx: number | null = null;
  if (e.key === 'ArrowRight') nextIdx = (idx + 1) % ids.length;
  else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + ids.length) % ids.length;
  else if (e.key === 'Home') nextIdx = 0;
  else if (e.key === 'End') nextIdx = ids.length - 1;
  if (nextIdx === null) return;

  e.preventDefault();
  const nextId = ids[nextIdx];
  onSelect(nextId);
  const tabList = e.currentTarget;
  requestAnimationFrame(() => {
    const btns = tabList.querySelectorAll<HTMLButtonElement>('[role="tab"], [data-hub-tab="true"]');
    btns[nextIdx!]?.focus();
  });
}
