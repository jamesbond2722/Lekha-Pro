/**
 * Dispatches `beforeprint` and waits two animation frames so virtualized or
 * windowed tables render all filtered rows before Chromium captures print output.
 */
export function triggerReportPrint(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new Event('beforeprint'));
  } catch {
    // Ignore in environments without Event constructor support
  }
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    });
  } else {
    window.print();
  }
}
