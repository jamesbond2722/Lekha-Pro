import * as http from 'http';
import {
  buildCompanyListXml,
  buildCompanyProfileXml,
  extractCompanyInfos,
  validatePort,
  type LiveCompanyInfo
} from './liveTallyQueries';
import {
  formatLiveSyncError,
  isSplitEligibleError,
  postLoopbackXml,
  tryOptionalXml,
  type LiveXmlDocument
} from './liveTallyTransport';
import { pullMastersInChunks } from './liveTallyMastersSync';
import { prepareVoucherChunks, pullVouchersInBatches } from './liveTallyVouchersSync';
import { mergeParsedBundlesInNode, parseTallyXmlInNode } from './tallyNodeXmlParser';
import { TallyGate } from './tallyGate';
import type { TallyParsedBundle } from '../../src/shared/tallyImportTypes';

export type { LiveCompanyInfo, LiveXmlDocument };
export { postLoopbackXml };

export interface LivePingResult {
  connected: boolean;
  port: number;
  companies: string[];
  companyDetails?: LiveCompanyInfo[];
  message: string;
}

export interface LiveProgressUpdate {
  step: number;
  totalSteps: number;
  stage: string;
  detail: string;
  vouchersPulled?: number;
}

export interface LiveFetchOptions {
  port?: number;
  companyName?: string;
  fromDate?: string;
  toDate?: string;
  chunkDays?: number;
  timeoutMs?: number;
  parseInMain?: boolean;
  onProgress?: (progress: LiveProgressUpdate) => void;
  isAborted?: () => boolean;
}

export interface LiveFetchResult {
  success: boolean;
  port: number;
  companyName?: string;
  detectedFromDate?: string;
  detectedToDate?: string;
  mastersXml?: string;
  vouchersXml?: string;
  xmlDocuments?: LiveXmlDocument[];
  parsedBundle?: TallyParsedBundle;
  vouchersCount?: number;
  warnings?: string[];
  canRetrySmallerBatches?: boolean;
  error?: string;
}

export function extractCompanyNamesFromResponse(xml: string): string[] {
  return extractCompanyInfos(xml).map((c) => c.name);
}

export async function checkLiveDesktopConnection(
  portInput?: number,
  transport: typeof http.request = http.request
): Promise<LivePingResult> {
  const port = validatePort(portInput);
  try {
    const raw = await postLoopbackXml(port, buildCompanyListXml(), 6000, transport);
    const companyDetails = extractCompanyInfos(raw);
    const companies = companyDetails.map((c) => c.name);
    return {
      connected: true,
      port,
      companies,
      companyDetails,
      message:
        companies.length > 0
          ? `Connected on port ${port}. Found ${companies.length} open company(s).`
          : `Port ${port} responded, but no company is open right now.`
    };
  } catch (err: any) {
    return {
      connected: false,
      port,
      companies: [],
      companyDetails: [],
      message: formatLiveSyncError(err, port)
    };
  }
}

export async function fetchLiveDesktopData(
  options: LiveFetchOptions = {},
  transport: typeof http.request = http.request
): Promise<LiveFetchResult> {
  const port = validatePort(options.port);
  const requestTimeout = options.timeoutMs ?? 180000;
  const masterTimeout = Math.min(requestTimeout, 90000);
  const warnings: string[] = [];
  const masterDocs: LiveXmlDocument[] = [];
  const voucherDocs: LiveXmlDocument[] = [];
  const gate = new TallyGate({
    port,
    transport,
    softTimeoutMs: options.timeoutMs && options.timeoutMs < 5000 ? options.timeoutMs : 45_000,
    hardTimeoutMs: options.timeoutMs && options.timeoutMs < 5000 ? options.timeoutMs : 300_000,
    maxResponseBytes: 128 * 1024 * 1024,
    isCancelled: options.isAborted,
    onEvent: (ev) => {
      if (ev.type === 'slow') {
        options.onProgress?.({
          step: 7,
          totalSteps: 8,
          stage: 'vouchers',
          detail: `${ev.label} is taking ${Math.round((ev.ms || 45000) / 1000)}s+ — waiting safely without freezing TallyPrime...`
        });
      } else if (ev.type === 'draining') {
        options.onProgress?.({
          step: 7,
          totalSteps: 8,
          stage: 'vouchers',
          detail: 'Waiting for TallyPrime to finish current export before continuing...'
        });
      }
    }
  });

  try {
    if (options.isAborted?.()) throw new Error('Live sync was cancelled by user.');
    options.onProgress?.({
      step: 1,
      totalSteps: 7,
      stage: 'company',
      detail: 'Reading open company details & period...'
    });

    let effectiveCompany = options.companyName?.trim() || undefined;
    let effectiveFrom = options.fromDate?.trim() || undefined;
    let effectiveTo = options.toDate?.trim() || undefined;

    const listRaw = await tryOptionalXml(port, buildCompanyListXml(), 8000, transport, gate, 'List of Companies');
    const infos = listRaw ? extractCompanyInfos(listRaw) : [];
    const matchedInfo =
      (effectiveCompany && infos.find((c) => c.name.toLowerCase() === effectiveCompany!.toLowerCase())) ||
      infos[0];

    if (matchedInfo) {
      if (!effectiveCompany) effectiveCompany = matchedInfo.name;
      if (!effectiveFrom && matchedInfo.fromDate) effectiveFrom = matchedInfo.fromDate;
      if (!effectiveTo && matchedInfo.toDate) effectiveTo = matchedInfo.toDate;
    }

    const parseInMain = Boolean(options.parseInMain);
    const parsedChunks: TallyParsedBundle[] = [];
    const pushDoc = (label: string, xml: string, target: LiveXmlDocument[]) => {
      if (!xml || !xml.trim().includes('<')) return;
      if (parseInMain) {
        try {
          parsedChunks.push(parseTallyXmlInNode(xml, label));
        } catch (err: any) {
          warnings.push(`${label}: ${formatLiveSyncError(err, port)}`);
        }
      } else {
        target.push({ label, xml });
      }
    };

    const companyProfileXml = await tryOptionalXml(port, buildCompanyProfileXml(effectiveCompany), 15000, transport, gate, 'Company Profile');
    if (companyProfileXml) {
      pushDoc('Company Profile', companyProfileXml, masterDocs);
      const pInfo = extractCompanyInfos(companyProfileXml)[0];
      if (pInfo) {
        if (!effectiveFrom && pInfo.fromDate) effectiveFrom = pInfo.fromDate;
        if (!effectiveTo && pInfo.toDate) effectiveTo = pInfo.toDate;
      }
    }

    const chunks = await prepareVoucherChunks({
      port,
      companyName: effectiveCompany,
      fromIso: effectiveFrom,
      toIso: effectiveTo,
      chunkDays: options.chunkDays,
      transport,
      onProgress: options.onProgress,
      isAborted: options.isAborted
    });
    const totalSteps = 6 + Math.max(1, chunks.length);

    if (options.isAborted?.()) throw new Error('Live sync was cancelled by user.');
    await pullMastersInChunks({
      port, companyName: effectiveCompany, masterTimeout, totalSteps,
      transport, onProgress: options.onProgress, pushDoc, masterDocs, warnings, gate
    });

    const vouchersCount = await pullVouchersInBatches(
      {
        port,
        companyName: effectiveCompany,
        fromIso: effectiveFrom,
        toIso: effectiveTo,
        chunkDays: options.chunkDays,
        requestTimeout,
        transport,
        onProgress: options.onProgress,
        isAborted: options.isAborted,
        pushDoc,
        voucherDocs,
        warnings,
        gate
      },
      chunks,
      totalSteps
    );

    if (parseInMain) {
      if (parsedChunks.length === 0) {
        return {
          success: false,
          port,
          error: 'Local desktop server responded, but no masters or voucher records were returned.'
        };
      }
      const parsedBundle = mergeParsedBundlesInNode(parsedChunks);
      if (warnings.length > 0) {
        parsedBundle.logs = [...parsedBundle.logs, ...warnings];
      }
      return {
        success: true,
        port,
        companyName: effectiveCompany,
        detectedFromDate: effectiveFrom,
        detectedToDate: effectiveTo,
        parsedBundle,
        vouchersCount,
        warnings: warnings.length > 0 ? warnings : undefined
      };
    }

    const SAFE_JOIN_CHARS = 8_000_000;
    const joinIfSmall = (docs: LiveXmlDocument[]): string | undefined => {
      const total = docs.reduce((s, d) => s + d.xml.length, 0);
      return total < SAFE_JOIN_CHARS ? docs.map((d) => d.xml).join('\n') : undefined;
    };

    const xmlDocuments = [...masterDocs, ...voucherDocs];
    return {
      success: true,
      port,
      companyName: effectiveCompany,
      detectedFromDate: effectiveFrom,
      detectedToDate: effectiveTo,
      mastersXml: joinIfSmall(masterDocs),
      vouchersXml: joinIfSmall(voucherDocs),
      xmlDocuments,
      vouchersCount,
      warnings: warnings.length > 0 ? warnings : undefined
    };
  } catch (err: any) {
    return {
      success: false,
      port,
      canRetrySmallerBatches: isSplitEligibleError(err),
      error: formatLiveSyncError(err, port)
    };
  }
}
