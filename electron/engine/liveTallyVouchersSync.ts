import type * as http from 'http';
import {
  buildDateChunks,
  buildDayBookXml,
  buildPeriodVouchersCollectionXml,
  computeFyEndFromStart,
  type DateChunk
} from './liveTallyQueries';
import {
  countVouchersInXml,
  fetchVoucherChunkRecursive,
  formatLiveSyncError,
  isSplitEligibleError,
  postViaGateOrDirect,
  type LiveXmlDocument
} from './liveTallyTransport';
import { isCancelledError } from './tallyErrors';
import type { TallyGate } from './tallyGate';
import type { LiveProgressUpdate } from './liveTallyConnector';

export interface PullVouchersArgs {
  port: number;
  companyName?: string;
  fromIso?: string;
  toIso?: string;
  chunkDays?: number;
  requestTimeout: number;
  transport: typeof http.request;
  onProgress?: (progress: LiveProgressUpdate) => void;
  isAborted?: () => boolean;
  pushDoc: (label: string, xml: string, target: LiveXmlDocument[]) => void;
  voucherDocs: LiveXmlDocument[];
  warnings: string[];
  gate?: TallyGate;
}

export async function prepareVoucherChunks(args: {
  port: number;
  companyName?: string;
  fromIso?: string;
  toIso?: string;
  chunkDays?: number;
  transport: typeof http.request;
  onProgress?: (progress: LiveProgressUpdate) => void;
  isAborted?: () => boolean;
}): Promise<DateChunk[]> {
  return buildDateChunks(args.fromIso, args.toIso, args.chunkDays);
}

export async function pullVouchersInBatches(
  args: PullVouchersArgs,
  chunks: DateChunk[],
  totalSteps: number
): Promise<number> {
  const { port, companyName, fromIso, toIso, requestTimeout, transport, onProgress, isAborted, pushDoc, voucherDocs, warnings, gate } = args;
  let vouchersCount = 0;

  // Fast Path: Try 1 slim zero-formula Collection export through TallyGate first.
  // Avoids Tally's slow Formulae scan and pulls ~3,000 vouchers across all 12 months in ~26s.
  if (gate && chunks.length > 0 && !isAborted?.()) {
    onProgress?.({
      step: 7,
      totalSteps,
      stage: 'vouchers',
      detail: 'Pulling period vouchers in single fast pass (no Tally formula freeze)...',
      vouchersPulled: 0
    });
    try {
      const fastXml = await postViaGateOrDirect(
        port,
        buildPeriodVouchersCollectionXml(companyName, fromIso, toIso),
        requestTimeout < 5000 ? requestTimeout : Math.max(requestTimeout, 180000),
        transport,
        'All period vouchers',
        gate
      );
      if (/<COLLECTION\b/i.test(fastXml)) {
        const pulled = countVouchersInXml(fastXml);
        if (pulled > 0) {
          vouchersCount = pulled;
          pushDoc('Period Vouchers', fastXml, voucherDocs);
          warnings.push(`Fast single-pass sync pulled ${pulled} voucher record(s) across period.`);
          onProgress?.({
            step: totalSteps,
            totalSteps,
            stage: 'vouchers',
            detail: `Loaded ${pulled} voucher(s) cleanly.`,
            vouchersPulled: pulled
          });
          return pulled;
        }
        return 0;
      }
    } catch (fastErr: any) {
      if (isCancelledError(fastErr) || String(fastErr?.message || '').includes('LIVE_SYNC_CANCELLED')) {
        throw fastErr;
      }
      if (!isSplitEligibleError(fastErr)) throw fastErr;
      warnings.push('Single-pass export exceeded size/time threshold; falling back to chunked batches.');
    }
  }

  if (chunks.length > 0) {
    const chunkTimeout = requestTimeout < 5000 ? requestTimeout : Math.max(requestTimeout, 120000);
    for (let i = 0; i < chunks.length; i++) {
      if (isAborted?.()) throw new Error('LIVE_SYNC_CANCELLED');
      const chunk = chunks[i];
      const emitChunkProgress = (sub?: string) =>
        onProgress?.({
          step: 7 + i,
          totalSteps,
          stage: 'vouchers',
          detail: sub
            ? `Pulling vouchers: ${chunk.label} (${i + 1}/${chunks.length}) — ${sub}`
            : `Pulling vouchers: ${chunk.label} (${i + 1}/${chunks.length})...`,
          vouchersPulled: vouchersCount
        });
      emitChunkProgress();
      try {
        const docs = await fetchVoucherChunkRecursive(
          port, companyName, chunk, chunkTimeout, transport, 0,
          (sub) => emitChunkProgress(sub), isAborted, gate
        );
        let monthPulled = 0;
        for (const d of docs) {
          const c = countVouchersInXml(d.xml);
          monthPulled += c;
          vouchersCount += c;
          pushDoc(d.label, d.xml, voucherDocs);
        }
        warnings.push(`${chunk.label}: ${monthPulled} voucher(s) pulled`);
        emitChunkProgress(`${monthPulled} vouchers`);
      } catch (chunkErr: any) {
        if (isCancelledError(chunkErr)) throw chunkErr;
        const msg = String(chunkErr?.message || chunkErr || '');
        if (/LIVE_SYNC_CANCELLED|cancelled|ECONNREFUSED|ECONNRESET|UNREACHABLE|TALLY_ERROR/i.test(msg)) {
          throw chunkErr;
        }
        warnings.push(`Skipped ${chunk.label}: ${formatLiveSyncError(chunkErr, port)}`);
        emitChunkProgress('skipped (timed out)');
      }
    }
    return vouchersCount;
  }

  onProgress?.({ step: 7, totalSteps, stage: 'vouchers', detail: 'Pulling Day Book vouchers...', vouchersPulled: 0 });
  try {
    const rawVouchers = await postViaGateOrDirect(
      port,
      buildDayBookXml(companyName, fromIso, toIso),
      requestTimeout,
      transport,
      'Live Daybook',
      gate
    );
    if (rawVouchers && rawVouchers.trim().includes('<')) {
      vouchersCount += countVouchersInXml(rawVouchers);
      pushDoc('Live Daybook', rawVouchers, voucherDocs);
    }
  } catch (dbErr: any) {
    if (!isSplitEligibleError(dbErr)) throw dbErr;
    const yr = new Date().getUTCFullYear();
    const defaultStart = fromIso || `${yr}-04-01`;
    const defaultEnd = toIso || computeFyEndFromStart(defaultStart) || `${yr + 1}-03-31`;
    const fallbackChunks = buildDateChunks(defaultStart, defaultEnd, args.chunkDays ?? 7);
    warnings.push('Full Day Book response was too large; automatically switched to progressive date batches.');
    for (const fc of fallbackChunks) {
      const docs = await fetchVoucherChunkRecursive(port, companyName, fc, requestTimeout, transport, 0, undefined, isAborted, gate);
      for (const d of docs) {
        vouchersCount += countVouchersInXml(d.xml);
        pushDoc(d.label, d.xml, voucherDocs);
      }
    }
  }
  return vouchersCount;
}
