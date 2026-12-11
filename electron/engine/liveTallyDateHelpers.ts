export interface DateChunk {
  fromIso: string;
  toIso: string;
  label: string;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function toCompactDate(isoDate?: string): string {
  if (!isoDate) return '';
  return isoDate.replace(/[^0-9]/g, '').slice(0, 8);
}

export function compactToIsoDate(raw?: string): string | undefined {
  if (!raw) return undefined;
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits.length !== 8) return undefined;
  const y = Number(digits.slice(0, 4));
  const m = Number(digits.slice(4, 6));
  const d = Number(digits.slice(6, 8));
  if (y < 1950 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return undefined;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
}

/** Converts ISO `2025-04-01` to Tally TDL date literal `1-Apr-2025`. */
export function toTallyDateLiteral(isoDate?: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const y = isoDate.slice(0, 4);
  const mIdx = parseInt(isoDate.slice(5, 7), 10) - 1;
  const d = parseInt(isoDate.slice(8, 10), 10);
  const mon = MONTH_NAMES[mIdx];
  if (!mon || !d) return '';
  return `${d}-${mon}-${y}`;
}

function toFourDigitYear(yStr: string): string {
  if (yStr.length === 4) return yStr;
  const n = Number(yStr);
  return String(n >= 70 ? 1900 + n : 2000 + n);
}

export function computeFyEndFromStart(startIso: string): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startIso)) return undefined;
  const y = Number(startIso.slice(0, 4));
  const m = Number(startIso.slice(5, 7));
  const endYear = m >= 4 ? y + 1 : y;
  return `${endYear}-03-31`;
}

/**
 * Fallback date extractor when a Tally company name embeds its FY, e.g.
 * "KSPCB 01.04.22 TO 31.03.23" or "ABC 01-04-2024 to 31-03-2025".
 */
export function inferDatesFromCompanyName(name: string): { fromDate?: string; toDate?: string } {
  const rangeRe = /(\d{2})[./-](\d{2})[./-](\d{2,4})\s*(?:to|-|–)\s*(\d{2})[./-](\d{2})[./-](\d{2,4})/i;
  const match = rangeRe.exec(name);
  if (match) {
    const [, d1, m1, y1, d2, m2, y2] = match;
    const fyStart = `${toFourDigitYear(y1)}-${m1}-${d1}`;
    const fyEnd = `${toFourDigitYear(y2)}-${m2}-${d2}`;
    return { fromDate: fyStart, toDate: fyEnd };
  }
  const fromMonthRe = /\bfrom\s+(\d{1,2})[-./\s]([a-z]{3,9})[-./\s](\d{2,4})\b/i;
  const fromMatch = fromMonthRe.exec(name);
  if (fromMatch) {
    const day = String(parseInt(fromMatch[1], 10) || 1).padStart(2, '0');
    const mIdx = MONTH_NAMES.findIndex((m) => fromMatch[2].toLowerCase().startsWith(m.toLowerCase()));
    if (mIdx >= 0) {
      const fromDate = `${toFourDigitYear(fromMatch[3])}-${String(mIdx + 1).padStart(2, '0')}-${day}`;
      return { fromDate, toDate: computeFyEndFromStart(fromDate) };
    }
  }
  const fyYearRe = /\b(20\d{2})\s*[-/]\s*(\d{2}|20\d{2})\b/;
  const fyMatch = fyYearRe.exec(name);
  if (fyMatch) {
    const startYear = fyMatch[1];
    const endYear = toFourDigitYear(fyMatch[2]);
    return { fromDate: `${startYear}-04-01`, toDate: `${endYear}-03-31` };
  }
  return {};
}

function formatIsoUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildMonthlyDateChunks(fromIso?: string, toIso?: string): DateChunk[] {
  if (!fromIso || !toIso || !/^\d{4}-\d{2}-\d{2}$/.test(fromIso) || !/^\d{4}-\d{2}-\d{2}$/.test(toIso)) {
    return [];
  }
  const start = new Date(`${fromIso}T00:00:00Z`);
  const end = new Date(`${toIso}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return [];
  }

  const chunks: DateChunk[] = [];
  let cursor = new Date(start.getTime());
  let guard = 0;
  while (cursor <= end && guard < 120) {
    guard += 1;
    const year = cursor.getUTCFullYear();
    const month = cursor.getUTCMonth();
    const monthEnd = new Date(Date.UTC(year, month + 1, 0));
    const chunkEnd = monthEnd < end ? monthEnd : end;
    chunks.push({
      fromIso: formatIsoUtc(cursor),
      toIso: formatIsoUtc(chunkEnd),
      label: `${MONTH_NAMES[month]} ${year}`
    });
    cursor = new Date(Date.UTC(chunkEnd.getUTCFullYear(), chunkEnd.getUTCMonth(), chunkEnd.getUTCDate() + 1));
  }
  return chunks;
}

export function buildDateChunks(fromIso?: string, toIso?: string, chunkDays?: number): DateChunk[] {
  if (!chunkDays || chunkDays >= 28) {
    return buildMonthlyDateChunks(fromIso, toIso);
  }
  if (!fromIso || !toIso || !/^\d{4}-\d{2}-\d{2}$/.test(fromIso) || !/^\d{4}-\d{2}-\d{2}$/.test(toIso)) {
    return [];
  }
  const start = new Date(`${fromIso}T00:00:00Z`);
  const end = new Date(`${toIso}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return [];
  }
  const step = Math.max(1, Math.min(28, Math.floor(chunkDays)));
  const chunks: DateChunk[] = [];
  let cursor = new Date(start.getTime());
  let guard = 0;
  while (cursor <= end && guard < 1500) {
    guard += 1;
    const rawEnd = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate() + step - 1));
    const chunkEnd = rawEnd < end ? rawEnd : end;
    const fIso = formatIsoUtc(cursor);
    const tIso = formatIsoUtc(chunkEnd);
    chunks.push({ fromIso: fIso, toIso: tIso, label: `${fIso} → ${tIso}` });
    cursor = new Date(Date.UTC(chunkEnd.getUTCFullYear(), chunkEnd.getUTCMonth(), chunkEnd.getUTCDate() + 1));
  }
  return chunks;
}

export function splitChunkInHalf(chunk: DateChunk): [DateChunk, DateChunk] | null {
  const start = new Date(`${chunk.fromIso}T00:00:00Z`);
  const end = new Date(`${chunk.toIso}T00:00:00Z`);
  const diffDays = Math.round((end.getTime() - start.getTime()) / 86400000);
  if (diffDays < 1) return null;
  const mid = new Date(start.getTime() + Math.floor(diffDays / 2) * 86400000);
  const next = new Date(mid.getTime() + 86400000);
  const midIso = formatIsoUtc(mid);
  const nextIso = formatIsoUtc(next);
  return [
    { fromIso: chunk.fromIso, toIso: midIso, label: `${chunk.label} (Part 1)` },
    { fromIso: nextIso, toIso: chunk.toIso, label: `${chunk.label} (Part 2)` }
  ];
}

const SHORT_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function normalizeVoucherDateToCompact(raw: string): string {
  const cleaned = raw.replace(/&#\d+;/g, '').trim();
  if (!cleaned) return '';
  if (/^\d{8}$/.test(cleaned)) return cleaned;
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(cleaned);
  if (isoMatch) return `${isoMatch[1]}${isoMatch[2].padStart(2, '0')}${isoMatch[3].padStart(2, '0')}`;
  const dmyTextMatch = /^(\d{1,2})[-/\s]([a-z]{3,9})[-/\s](\d{2,4})$/i.exec(cleaned);
  if (dmyTextMatch) {
    const mIdx = SHORT_MONTHS.findIndex((m) => dmyTextMatch[2].toLowerCase().startsWith(m));
    if (mIdx >= 0) {
      const yNum = Number(dmyTextMatch[3]);
      const fullYear = dmyTextMatch[3].length === 2 ? String(yNum >= 70 ? 1900 + yNum : 2000 + yNum) : dmyTextMatch[3];
      return `${fullYear}${String(mIdx + 1).padStart(2, '0')}${dmyTextMatch[1].padStart(2, '0')}`;
    }
  }
  return '';
}

export function inspectVoucherDatesInRange(
  xml: string,
  fromIso: string,
  toIso: string
): { total: number; inRange: number; outOfRange: number } {
  if (!xml) return { total: 0, inRange: 0, outOfRange: 0 };
  const fromCompact = toCompactDate(fromIso);
  const toCompact = toCompactDate(toIso);
  const voucherRe = /<VOUCHER\b[^>]*>([\s\S]*?)<\/VOUCHER>/gi;
  let total = 0;
  let inRange = 0;
  let outOfRange = 0;
  let m: RegExpExecArray | null;
  while ((m = voucherRe.exec(xml)) !== null) {
    total += 1;
    const body = m[1] || '';
    const dateRaw =
      /<DATE[^>]*>([^<]*)<\/DATE>/i.exec(body)?.[1] ||
      /<EFFECTIVEDATE[^>]*>([^<]*)<\/EFFECTIVEDATE>/i.exec(body)?.[1] ||
      '';
    const compact = normalizeVoucherDateToCompact(dateRaw);
    if (!compact || !fromCompact || !toCompact) {
      if (compact) inRange += 1;
      continue;
    }
    if (compact >= fromCompact && compact <= toCompact) inRange += 1;
    else outOfRange += 1;
  }
  return { total, inRange, outOfRange };
}

/**
 * Builds count-capped active date chunks from a lightweight <FETCH>DATE</FETCH>
 * index response, automatically skipping empty dates so Tally never freezes on blank periods.
 */
export function buildAdaptiveChunksFromIndex(
  indexXml: string,
  fromIso?: string,
  toIso?: string,
  maxVouchersPerBatch = 60,
  maxSpanDays = 7
): { chunks: DateChunk[]; indexedTotal: number } {
  if (!indexXml) return { chunks: [], indexedTotal: 0 };
  const fromCompact = toCompactDate(fromIso);
  const toCompact = toCompactDate(toIso);
  const dateCounts = new Map<string, number>();
  const voucherRe = /<VOUCHER\b[^>]*>([\s\S]*?)<\/VOUCHER>/gi;
  let m: RegExpExecArray | null;
  while ((m = voucherRe.exec(indexXml)) !== null) {
    const raw = /<DATE[^>]*>([^<]*)<\/DATE>/i.exec(m[1] || '')?.[1] || '';
    const compact = normalizeVoucherDateToCompact(raw);
    if (!compact || compact.length !== 8) continue;
    if (fromCompact && compact < fromCompact) continue;
    if (toCompact && compact > toCompact) continue;
    const iso = `${compact.slice(0, 4)}-${compact.slice(4, 6)}-${compact.slice(6, 8)}`;
    dateCounts.set(iso, (dateCounts.get(iso) || 0) + 1);
  }

  const sortedDates = Array.from(dateCounts.keys()).sort();
  if (sortedDates.length === 0) return { chunks: [], indexedTotal: 0 };

  let indexedTotal = 0;
  const chunks: DateChunk[] = [];
  let batchStart = sortedDates[0];
  let batchEnd = sortedDates[0];
  let batchCount = 0;

  for (const d of sortedDates) {
    const count = dateCounts.get(d) || 0;
    indexedTotal += count;
    const spanDays = Math.round(
      (new Date(`${d}T00:00:00Z`).getTime() - new Date(`${batchStart}T00:00:00Z`).getTime()) / 86400000
    ) + 1;
    if (batchCount > 0 && (batchCount + count > maxVouchersPerBatch || spanDays > maxSpanDays)) {
      chunks.push({ fromIso: batchStart, toIso: batchEnd, label: batchStart === batchEnd ? batchStart : `${batchStart} → ${batchEnd}` });
      batchStart = d;
      batchEnd = d;
      batchCount = count;
    } else {
      batchEnd = d;
      batchCount += count;
    }
  }
  if (batchCount > 0) {
    chunks.push({ fromIso: batchStart, toIso: batchEnd, label: batchStart === batchEnd ? batchStart : `${batchStart} → ${batchEnd}` });
  }
  return { chunks, indexedTotal };
}
