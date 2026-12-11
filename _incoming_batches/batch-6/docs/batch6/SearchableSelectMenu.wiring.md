# SearchableSelectMenu.tsx â€” Batch 6 Auto-Flip Wiring

> **Antigravity instruction:** This is a wiring doc, NOT a file replacement.
> The existing `src/components/common/SearchableSelectMenu.tsx` has unseen
> content beyond what Section 4A of the master spec documented. Do **not**
> replace the file. Apply the following intents inside the existing render
> path.

---

## Context

Screenshot 17 shows `SearchableSelectMenu` clipping off the bottom of the
viewport when the trigger is near the bottom edge. The fix is:

1. Measure available space **below** and **above** the trigger with
   `getBoundingClientRect()`.
2. If there's not enough space below (menu height + 220 px threshold), flip
   upward.
3. Cap the menu's `maxHeight` so it never overflows the viewport.
4. On `ArrowUp` / `ArrowDown`, call `scrollIntoView({ block: 'nearest' })` on
   the highlighted option so keyboard navigation stays visible.

The pure decision logic already lives in
`src/utils/scrollAndFocusGuards.ts` â†’ `computeDropdownPlacement()`.

---

## Block 1 â€” Import the pure helper

**Slot:** Top of `SearchableSelectMenu.tsx`, next to existing imports.

```tsx
import { computeDropdownPlacement } from '../../utils/scrollAndFocusGuards';
```

---

## Block 2 â€” Measure trigger position on open

**Slot:** Inside the menu component, wherever it currently sets `isOpen` /
renders the `<ul>` dropdown (search for `isOpen &&` or `role="listbox"`).

Add a `triggerRef` on the trigger input (if not already present) and a state
for placement:

```tsx
const triggerRef = React.useRef<HTMLDivElement | null>(null);
const menuRef = React.useRef<HTMLUListElement | null>(null);
const [placement, setPlacement] = React.useState<{
  placement: 'below' | 'above';
  maxHeight: number;
}>({ placement: 'below', maxHeight: 320 });

React.useLayoutEffect(() => {
  if (!isOpen || !triggerRef.current) return;
  const rect = triggerRef.current.getBoundingClientRect();
  const menuHeight = menuRef.current?.scrollHeight ?? 320;
  setPlacement(computeDropdownPlacement({
    triggerRect: { top: rect.top, bottom: rect.bottom, height: rect.height },
    menuHeight,
    viewport: { height: window.innerHeight },
    thresholdPx: 220,
  }));
}, [isOpen, options.length]);
```

**Contract:** `isOpen` and `options` must already exist as state / props in
the current component. If `options` is named differently (e.g. `items`),
use that name. The `220` threshold matches Screenshot 17 â€” do not change it.

---

## Block 3 â€” Render the menu with computed placement + maxHeight

**Slot:** Wherever the `<ul role="listbox">` currently renders.

Replace the existing static positioning classes with:

```tsx
<ul
  ref={menuRef}
  role="listbox"
  className={
    placement.placement === 'above'
      ? 'absolute z-30 left-0 right-0 bottom-full mb-1 overflow-auto bg-surface border border-line rounded shadow-sm'
      : 'absolute z-30 left-0 right-0 top-full mt-1 overflow-auto bg-surface border border-line rounded shadow-sm'
  }
  style={{ maxHeight: placement.maxHeight }}
>
  {/* existing option rendering preserved verbatim */}
</ul>
```

**Contract:** Keep `role="listbox"` and the existing `<li role="option">`
inside. Only the outer `<ul>` classes and `style` change. Do not touch the
option rendering or keyboard handlers in this block.

---

## Block 4 â€” `scrollIntoView` on arrow key navigation

**Slot:** Wherever `ArrowUp` / `ArrowDown` currently update `activeIdx`
(search for `activeIdx` or `onArrowDown`).

After the `setActiveIdx(...)` call, add:

```tsx
// Defer one tick so the highlighted option is rendered before scrolling.
window.setTimeout(() => {
  const menu = menuRef.current;
  if (!menu) return;
  const active = menu.querySelector<HTMLElement>(`[data-option-idx="${newIdx}"]`);
  active?.scrollIntoView({ block: 'nearest' });
}, 0);
```

Where `newIdx` is the computed next index (either `Math.min(hits.length - 1, activeIdx + 1)` or `Math.max(0, activeIdx - 1)` depending on the key).

**Contract:** The option `<li>` elements must expose `data-option-idx={idx}`
for `scrollIntoView` to find them. If they don't currently carry that
attribute, add it â€” it's a data attribute, invisible to users, and does not
trigger `check-raw-uuids.mjs` because that check only flags
template-literal interpolation of UUID prefixes.

---

## Block 5 â€” Attach `triggerRef` to the trigger container

**Slot:** The outer `<div>` that wraps the search input + clear button.

```tsx
<div ref={triggerRef} className="relative ...existing classes...">
```

**Contract:** If the existing outer div uses a different ref, rename or
combine. The ref must point to the **wrapper** (not the `<input>`), because
we need its bounding rect to include the input's padding and border.

---

## Verification

After merging this wiring:

1. **Vitest:** `npx vitest run tests/batch6*.test.ts` â€” the
   `computeDropdownPlacement` unit tests (Turn 3) cover the flip logic
   independently.
2. **Manual:** Open a `LedgerPicker` near the bottom of the viewport. The
   dropdown must flip upward and be fully visible. The screenshot 17
   reproducer is the "Add Entry Line" row's ledger picker on a long voucher.
3. **Keyboard:** Arrow through 50+ options with `ArrowDown`. The highlighted
   row must stay visible (scrollIntoView fires per keypress).
4. **CI:** `node scripts/check-colors.mjs` must still pass (this wiring
   introduces no raw palette classes â€” every class used here is a semantic
   token: `bg-surface`, `border-line`, `rounded`).

---

## Rollback

Remove the `computeDropdownPlacement` import, revert the `<ul>` classes to
their pre-wiring values, remove the `useLayoutEffect` block, and remove the
`scrollIntoView` call. The existing dropdown works without Batch 6 â€” the
auto-flip is a UX improvement, not a correctness fix.
