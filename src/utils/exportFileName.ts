/**
 * Readable export file-name builder (Phase P3 / Rule R1).
 * Always produces human-friendly filenames like `GSTR1_March_2026.xlsx`
 * or `Trial_Balance_Apr_2025_to_Mar_2026.pdf` — never opaque codes like `032026`.
 */

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const SHORT_MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

function sanitizeSegment(raw: string): string {
  return raw
    .trim()
    .replace(/[<>:"/\\|?*]+/g, ' ')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

/** Converts `2026-03`, `032026`, or `2026-03-01`..`2026-03-31` into a readable period tag. */
export function formatReadablePeriodSegment(opts: {
  periodLabel?: string;
  fromDate?: string;
  toDate?: string;
}): string {
  const raw = (opts.periodLabel || '').trim();

  // YYYY-MM (e.g. 2026-03 -> March_2026)
  const ym = /^(\d{4})-(\d{2})$/.exec(raw);
  if (ym) {
    const mIdx = Number(ym[2]) - 1;
    if (mIdx >= 0 && mIdx < 12) return `${MONTH_NAMES[mIdx]}_${ym[1]}`;
  }

  // MMYYYY (e.g. 032026 -> March_2026)
  const my = /^(\d{2})(\d{4})$/.exec(raw);
  if (my) {
    const mIdx = Number(my[1]) - 1;
    if (mIdx >= 0 && mIdx < 12) return `${MONTH_NAMES[mIdx]}_${my[2]}`;
  }

  if (opts.fromDate && opts.toDate) {
    const f = /^(\d{4})-(\d{2})-(\d{2})$/.exec(opts.fromDate.trim());
    const t = /^(\d{4})-(\d{2})-(\d{2})$/.exec(opts.toDate.trim());
    if (f && t) {
      const fm = Number(f[2]) - 1;
      const tm = Number(t[2]) - 1;
      if (f[1] === t[1] && fm === tm && fm >= 0 && fm < 12) {
        return `${MONTH_NAMES[fm]}_${f[1]}`;
      }
      if (fm >= 0 && fm < 12 && tm >= 0 && tm < 12) {
        return `${SHORT_MONTH_NAMES[fm]}_${f[1]}_to_${SHORT_MONTH_NAMES[tm]}_${t[1]}`;
      }
    }
  }

  if (raw) {
    return sanitizeSegment(raw);
  }
  return '';
}

export interface ReadableFileNameOptions {
  reportName: string;
  extension: 'xlsx' | 'csv' | 'pdf' | 'json' | 'png' | string;
  periodLabel?: string;
  fromDate?: string;
  toDate?: string;
  companyName?: string;
}

export function buildReadableExportFileName(opts: ReadableFileNameOptions): string {
  const base = sanitizeSegment(opts.reportName) || 'LekhaPro_Report';
  const period = formatReadablePeriodSegment({
    periodLabel: opts.periodLabel,
    fromDate: opts.fromDate,
    toDate: opts.toDate
  });
  const ext = opts.extension.replace(/^\./, '').toLowerCase() || 'xlsx';
  const parts = [base];
  if (period) parts.push(period);
  return `${parts.join('_')}.${ext}`;
}
