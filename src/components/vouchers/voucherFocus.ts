const INVOICE_FIRST_SELECTOR = '#voucher-party-select';

export function findFirstDataField(opts: { startAtLedger?: boolean } = {}): HTMLElement | null {
  const gridCell = opts.startAtLedger
    ? '[data-grid-id="voucher_ledger_grid"][data-grid-row="0"][data-grid-col="1"]'
    : '[data-grid-id][data-grid-row="0"][data-grid-col="0"]';

  const selectors = [
    INVOICE_FIRST_SELECTOR,
    gridCell,
    '#voucher-simple-account',
    '#voucher-guided-debit',
    '#voucher-guided-source',
    '#voucher-body-area input:not(:disabled), #voucher-body-area select:not(:disabled)'
  ];

  for (const sel of selectors) {
    const el = document.querySelector(sel) as HTMLElement | null;
    if (el) return el;
  }
  return null;
}

export function focusFirstDataField(opts: { startAtLedger?: boolean } = {}): boolean {
  const el = findFirstDataField(opts);
  el?.focus();
  return Boolean(el);
}
