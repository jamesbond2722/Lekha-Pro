import * as http from 'http';
import {
  buildDayBookXml,
  buildVoucherCollectionXml,
  splitChunkInHalf,
  type DateChunk
} from './liveTallyQueries';
import { inspectVoucherDatesInRange } from './liveTallyDateHelpers';
import { describeTallyError, isCancelledError } from './tallyErrors';
import { sanitizeTallyXml, type TallyGate } from './tallyGate';

export { inspectVoucherDatesInRange, sanitizeTallyXml as sanitizeTallyRawXml };

export interface LiveXmlDocument {
  label: string;
  xml: string;
}

export interface CollectionFetchOutcome {
  xml: string;
  warning?: string;
}

const DEFAULT_MAX_RESPONSE_BYTES = 96 * 1024 * 1024;

export function isSplitEligibleError(err: unknown): boolean {
  const code = (err as { code?: string })?.code;
  if (code === 'TIMEOUT' || code === 'TOO_LARGE' || code === 'BAD_RESPONSE') return true;
  const msg = String((err as any)?.message || err || '');
  return /timed out|ETIMEDOUT|CHUNK_TOO_LARGE|Invalid string length|string longer than|ERR_STRING_TOO_LONG/i.test(
    msg
  );
}

/** Extracts Tally <LINEERROR> diagnostics (e.g. Company Name mismatch) if present. */
export function extractTallyLineError(xml: string): string | null {
  if (!xml) return null;
  const m = xml.match(/<LINEERROR\b[^>]*>([\s\S]*?)<\/LINEERROR>/i);
  const msg = m?.[1]?.replace(/<[^>]*>/g, '').trim();
  return msg || null;
}

/** Converts low-level Node/HTTP/V8/SQLite errors into plain English for accountants. */
export function formatLiveSyncError(err: unknown, port = 9000): string {
  const raw = String((err as any)?.message || err || '').trim();
  if (/SQLITE_/i.test(raw)) {
    return 'Could not save this imported batch to your company database. Check free disk space or close other windows holding the file and try again.';
  }
  if (/Could not find|not found|company.*not.*open|LINEERROR/i.test(raw)) {
    return `Company Name mismatch on port ${port}: ${raw.replace(/^LINEERROR:\s*/i, '')}. Check that the exact company is open in the other software.`;
  }
  return describeTallyError(err, port);
}

/**
 * Posts an XML envelope strictly to the local loopback gateway on this PC
 * (`127.0.0.1`). No external network hosts are ever contacted.
 */
export function postLoopbackXml(
  port: number,
  xmlEnvelope: string,
  timeoutMs = 15000,
  transport: typeof http.request = http.request,
  maxBytes = DEFAULT_MAX_RESPONSE_BYTES
): Promise<string> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let hardTimer: ReturnType<typeof setTimeout> | null = null;
    const clearHardTimer = () => {
      if (hardTimer !== null) {
        clearTimeout(hardTimer);
        hardTimer = null;
      }
    };
    const finishResolve = (val: string) => {
      if (settled) return;
      settled = true;
      clearHardTimer();
      resolve(val);
    };
    const finishReject = (err: unknown) => {
      if (settled) return;
      settled = true;
      clearHardTimer();
      reject(err);
    };

    const req = transport(
      {
        hostname: '127.0.0.1',
        port,
        path: '/',
        method: 'POST',
        headers: {
          'Content-Type': 'application/xml; charset=utf-8',
          'Content-Length': Buffer.byteLength(xmlEnvelope, 'utf8')
        },
        timeout: timeoutMs
      },
      (res) => {
        const chunks: Buffer[] = [];
        let totalBytes = 0;
        res.on('data', (c) => {
          const piece = Buffer.isBuffer(c) ? c : Buffer.from(c);
          totalBytes += piece.length;
          if (totalBytes > maxBytes) {
            const err = new Error(
              `CHUNK_TOO_LARGE: Response exceeded ${Math.round(maxBytes / (1024 * 1024))} MB limit.`
            );
            finishReject(err);
            try {
              req.destroy(err);
            } catch {
              // Ignore stream cleanup errors
            }
            return;
          }
          chunks.push(piece);
        });
        res.on('end', () => {
          if (settled) return;
          try {
            const buf = Buffer.concat(chunks);
            if (buf.length > maxBytes) {
              finishReject(new Error(`CHUNK_TOO_LARGE: Response exceeded ${Math.round(maxBytes / (1024 * 1024))} MB limit.`));
              return;
            }
            const rawText =
              buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe
                ? buf.slice(2).toString('utf16le')
                : buf.toString('utf8');
            const text = sanitizeTallyXml(rawText);
            const lineErr = extractTallyLineError(text);
            if (lineErr && !/<(VOUCHER|LEDGER|GROUP|STOCKITEM|COMPANY)\b/i.test(text)) {
              finishReject(new Error(`LINEERROR: ${lineErr}`));
              return;
            }
            finishResolve(text);
          } catch (err: any) {
            const msg = String(err?.message || err || '');
            if (/Invalid string length|string longer than|ERR_STRING_TOO_LONG/i.test(msg)) {
              finishReject(new Error(`CHUNK_TOO_LARGE: ${msg}`));
            } else {
              finishReject(err);
            }
          }
        });
        res.on('error', finishReject);
      }
    );

    req.on('timeout', () => {
      const err = new Error(`Timed out after ${Math.round(timeoutMs / 1000)}s waiting for port ${port}.`);
      finishReject(err);
      try {
        req.destroy(err);
      } catch {
        // Ignore cleanup errors on already rejected socket
      }
    });
    req.on('error', finishReject);
    hardTimer = setTimeout(() => {
      const err = new Error(`Timed out after ${Math.round(timeoutMs / 1000)}s waiting for port ${port}.`);
      finishReject(err);
      try {
        req.destroy(err);
      } catch {
        // Ignore cleanup errors on already rejected socket
      }
    }, timeoutMs);
    req.write(xmlEnvelope);
    req.end();
  });
}

export async function postViaGateOrDirect(
  port: number,
  xmlReq: string,
  timeoutMs: number,
  transport: typeof http.request,
  label: string,
  gate?: TallyGate
): Promise<string> {
  if (gate) {
    const res = await gate.request(xmlReq, label, { hardTimeoutMs: timeoutMs });
    return res.text;
  }
  return postLoopbackXml(port, xmlReq, timeoutMs, transport);
}

export async function tryOptionalXml(
  port: number,
  xmlReq: string,
  timeoutMs: number,
  transport: typeof http.request,
  gate?: TallyGate,
  label = 'Optional query'
): Promise<string> {
  try {
    const res = await postViaGateOrDirect(port, xmlReq, timeoutMs, transport, label, gate);
    return res && res.includes('<') ? res : '';
  } catch (err) {
    if (isCancelledError(err)) throw err;
    return '';
  }
}

export async function fetchCollectionSafely(
  port: number,
  label: string,
  xmlReq: string,
  timeoutMs: number,
  transport: typeof http.request,
  gate?: TallyGate
): Promise<CollectionFetchOutcome> {
  try {
    const res = await postViaGateOrDirect(port, xmlReq, timeoutMs, transport, label, gate);
    return { xml: res && res.includes('<') ? res : '' };
  } catch (err: any) {
    if (isCancelledError(err)) throw err;
    return {
      xml: '',
      warning: `Skipped ${label}: ${formatLiveSyncError(err, port)}`
    };
  }
}

export function countVouchersInXml(xml: string): number {
  if (!xml) return 0;
  const cleaned = xml.replace(/<CMPINFO\b[^>]*>[\s\S]*?<\/CMPINFO>/gi, '');
  const matches = cleaned.match(/<VOUCHER\b/gi);
  return matches ? matches.length : 0;
}

export async function fetchVoucherChunkRecursive(
  port: number,
  companyName: string | undefined,
  chunk: DateChunk,
  timeoutMs: number,
  transport: typeof http.request,
  depth = 0,
  onStatus?: (subDetail: string) => void,
  isAborted?: () => boolean,
  gate?: TallyGate
): Promise<LiveXmlDocument[]> {
  if (isAborted?.()) {
    throw new Error('LIVE_SYNC_CANCELLED');
  }
  const stepTimeout = timeoutMs < 5000 ? timeoutMs : Math.max(timeoutMs, 120000);
  try {
    onStatus?.(`Fetching slim vouchers (${chunk.label})...`);
    const colXml = await postViaGateOrDirect(
      port,
      buildVoucherCollectionXml(companyName, chunk.fromIso, chunk.toIso),
      stepTimeout,
      transport,
      `Vouchers (${chunk.label})`,
      gate
    );
    const colInspect = inspectVoucherDatesInRange(colXml, chunk.fromIso, chunk.toIso);
    if (colInspect.inRange > 0) {
      return [{ label: `Vouchers (${chunk.label})`, xml: colXml }];
    }

    if (!/<COLLECTION\b/i.test(colXml)) {
      if (isAborted?.()) throw new Error('LIVE_SYNC_CANCELLED');
      onStatus?.(`Checking Day Book (${chunk.label})...`);
      const dbXml = await postViaGateOrDirect(
        port,
        buildDayBookXml(companyName, chunk.fromIso, chunk.toIso),
        stepTimeout,
        transport,
        `Day Book (${chunk.label})`,
        gate
      );
      if (inspectVoucherDatesInRange(dbXml, chunk.fromIso, chunk.toIso).inRange > 0) {
        return [{ label: `Vouchers (${chunk.label})`, xml: dbXml }];
      }
    }

    return [];
  } catch (err: any) {
    if (isCancelledError(err) || String(err?.message || '').includes('LIVE_SYNC_CANCELLED')) throw err;
    if (isSplitEligibleError(err) && depth < 3) {
      const halves = splitChunkInHalf(chunk);
      if (halves) {
        onStatus?.(`Splitting ${chunk.label} into ${halves[0].label} & ${halves[1].label}...`);
        await new Promise((r) => setTimeout(r, 300));
        const left = await fetchVoucherChunkRecursive(port, companyName, halves[0], timeoutMs, transport, depth + 1, onStatus, isAborted, gate);
        await new Promise((r) => setTimeout(r, 200));
        const right = await fetchVoucherChunkRecursive(port, companyName, halves[1], timeoutMs, transport, depth + 1, onStatus, isAborted, gate);
        return [...left, ...right];
      }
    }
    throw err;
  }
}
